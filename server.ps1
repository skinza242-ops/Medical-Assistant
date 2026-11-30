$ErrorActionPreference = "Stop"

[void][System.Reflection.Assembly]::LoadWithPartialName("System.Net.Http")

function Import-LocalEnvironment {
  $envPath = Join-Path $PSScriptRoot ".env"
  if (-not (Test-Path -LiteralPath $envPath)) {
    return
  }

  foreach ($line in Get-Content -LiteralPath $envPath) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith("#")) {
      continue
    }

    $parts = $trimmed -split "=", 2
    if ($parts.Count -ne 2) {
      continue
    }

    $name = $parts[0].Trim()
    $value = $parts[1].Trim()
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
      $value = $value.Substring(1, $value.Length - 2)
    }

    if (-not [Environment]::GetEnvironmentVariable($name, "Process")) {
      [Environment]::SetEnvironmentVariable($name, $value, "Process")
    }
  }
}

function Send-Json {
  param(
    [System.Net.HttpListenerContext]$Context,
    [int]$StatusCode,
    [object]$Value
  )

  $json = ConvertTo-Json -InputObject $Value -Depth 12 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $Context.Response.StatusCode = $StatusCode
  $Context.Response.ContentType = "application/json; charset=utf-8"
  $Context.Response.ContentLength64 = $bytes.Length
  $Context.Response.Headers["Cache-Control"] = "no-store"
  $Context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $Context.Response.Close()
}

function Get-OpenAIErrorMessage {
  param([string]$ResponseBody)

  try {
    $parsed = ConvertFrom-Json -InputObject $ResponseBody
    if ($parsed.error.message) {
      return [string]$parsed.error.message
    }
  } catch {
    # Use the HTTP status when the provider did not return a JSON error.
  }

  return "The AI provider returned an unexpected response."
}

function Get-ResponseText {
  param([object]$Response)

  if ($Response.output_text) {
    return [string]$Response.output_text
  }

  $textParts = @()
  foreach ($item in $Response.output) {
    if ($item.type -eq "message") {
      foreach ($content in $item.content) {
        if ($content.type -eq "output_text" -and $content.text) {
          $textParts += [string]$content.text
        }
      }
    }
  }

  return ($textParts -join "`n")
}

function Invoke-OpenAIJson {
  param(
    [string]$Endpoint,
    [object]$Payload
  )

  $json = ConvertTo-Json -InputObject $Payload -Depth 20 -Compress
  $content = [System.Net.Http.StringContent]::new($json, [System.Text.Encoding]::UTF8, "application/json")
  $response = $script:HttpClient.PostAsync($Endpoint, $content).GetAwaiter().GetResult()
  $responseBody = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  if (-not $response.IsSuccessStatusCode) {
    $message = Get-OpenAIErrorMessage -ResponseBody $responseBody
    throw "OpenAI request failed (HTTP $([int]$response.StatusCode)): $message"
  }

  return ConvertFrom-Json -InputObject $responseBody
}

function Get-DesignRecommendation {
  param(
    [string]$ImageDataUrl,
    [string]$Audience,
    [string]$PrintPreference
  )

  $prompt = @"
Study the uploaded fabric photo and create exactly five different, practical stitched outfit ideas for: $Audience. Base all ideas on the visible colors and print. User's print preference: $PrintPreference. If the preference is auto-detect, identify the print from the photo. If it differs from what is visible, trust the photo and mention uncertainty rather than inventing details. Include a mix of suitable styles such as shalwar kameez, frock, angrakha, kurti, or another appropriate design. Do not claim fabric details that cannot be seen. Give useful cutting instructions, including how to place a large print motif. Keep all suggestions modest and wearable.
Return only one valid JSON object with a string key fabricSummary and a designs array of exactly five objects. Each design object must have string keys name, tailoringDetails, and stylingTip. Write all values in simple Roman Urdu. Do not include markdown.
"@

  $payload = @{
    model = $script:VisionModel
    input = @(
      @{
        role = "user"
        content = @(
          @{ type = "input_text"; text = $prompt }
          @{ type = "input_image"; image_url = $ImageDataUrl; detail = "high" }
        )
      }
    )
    text = @{ format = @{ type = "json_object" } }
    max_output_tokens = 1600
  }

  $response = Invoke-OpenAIJson -Endpoint "https://api.openai.com/v1/responses" -Payload $payload
  $responseText = Get-ResponseText -Response $response
  if (-not $responseText) {
    throw "The AI could not return a design recommendation. Please try another fabric photo."
  }

  $responseText = $responseText.Trim()
  if ($responseText -match '^\s*```') {
    $responseText = $responseText -replace '^\s*```(?:json)?\s*', ""
    $responseText = $responseText -replace '\s*```\s*$', ""
  }

  try {
    $recommendation = ConvertFrom-Json -InputObject $responseText
  } catch {
    throw "The AI returned an unreadable design recommendation. Please try again."
  }

  if ([string]::IsNullOrWhiteSpace([string]$recommendation.fabricSummary) -or $recommendation.designs.Count -ne 5) {
    throw "The AI did not return five complete design ideas. Please try again."
  }

  foreach ($design in $recommendation.designs) {
    if ([string]::IsNullOrWhiteSpace([string]$design.name) -or
        [string]::IsNullOrWhiteSpace([string]$design.tailoringDetails) -or
        [string]::IsNullOrWhiteSpace([string]$design.stylingTip)) {
      throw "The AI returned an incomplete design idea. Please try again."
    }
  }

  return $recommendation
}

function New-TryOnPreview {
  param(
    [string]$ImageDataUrl,
    [string]$Audience,
    [object]$Design
  )

  $prompt = @"
Create a polished, realistic fashion catalogue photograph showing $Audience wearing this outfit. Use the uploaded image strictly as the textile reference: preserve its visible fabric colors, print, and motif as closely as possible, and turn that fabric into the tailored outfit described below. Show the complete outfit clearly, with a simple uncluttered background, natural pose, no text, logos, or watermark. For a baby girl, show a fully clothed, age-appropriate child in a modest, comfortable outfit and a non-suggestive pose. For an adult woman, use a modest, culturally appropriate outfit.
Design name: $($Design.name)
Tailoring details: $($Design.tailoringDetails)
Styling: $($Design.stylingTip)
"@

  $payload = @{
    model = $script:ImageModel
    images = @(@{ image_url = $ImageDataUrl })
    prompt = $prompt
    size = "1024x1536"
    quality = "medium"
    output_format = "jpeg"
  }

  $imageResponse = Invoke-OpenAIJson -Endpoint "https://api.openai.com/v1/images/edits" -Payload $payload
  if (-not $imageResponse.data -or -not $imageResponse.data[0].b64_json) {
    throw "The AI did not return a try-on image. Please try again."
  }

  return "data:image/jpeg;base64,$($imageResponse.data[0].b64_json)"
}

function Read-ImageRequest {
  param([object]$RequestData)

  $dataUrl = [string]$RequestData.imageDataUrl
  if ($dataUrl -notmatch '^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$') {
    throw "JPG, PNG ya WEBP fabric photo upload karein."
  }

  $imageBytes = [Convert]::FromBase64String(($Matches[2] -replace '\s', ""))
  if ($imageBytes.Length -eq 0 -or $imageBytes.Length -gt 8MB) {
    throw "Photo khaali hai ya 8 MB se bari hai."
  }

  return @{ dataUrl = $dataUrl; bytes = $imageBytes }
}

function Read-RequestData {
  param([System.Net.HttpListenerContext]$Context)

  if ($Context.Request.ContentLength64 -gt 12MB) {
    throw "Request bohat bari hai. 8 MB se chhoti photo select karein."
  }

  $reader = [System.IO.StreamReader]::new($Context.Request.InputStream, $Context.Request.ContentEncoding)
  return ConvertFrom-Json -InputObject $reader.ReadToEnd()
}

function Handle-DesignRequest {
  param([System.Net.HttpListenerContext]$Context)

  if (-not $script:ApiKey) {
    Send-Json -Context $Context -StatusCode 503 -Value @{ error = "AI API key set nahi hai. .env file mein OPENAI_API_KEY add karke server dobara chalayen." }
    return
  }

  try {
    $requestData = Read-RequestData -Context $Context
    $image = Read-ImageRequest -RequestData $requestData
    $audienceMap = @{
      baby = "Baby girl"
      woman = "Adult woman"
      both = "Baby girl and adult woman"
    }
    $printMap = @{
      auto = "AI photo se khud pehchane"
      phool = "Phool wala"
      dots = "Dots wala"
      multi = "Multi-color"
      plain = "Sada / plain"
    }
    $audienceKey = [string]$requestData.audience
    if (-not $audienceMap.ContainsKey($audienceKey)) {
      Send-Json -Context $Context -StatusCode 400 -Value @{ error = "Baby girl, ladies, ya dono mein se ek option chunein." }
      return
    }

    $printKey = [string]$requestData.printPreference
    if (-not $printMap.ContainsKey($printKey)) {
      $printKey = "auto"
    }

    $recommendation = Get-DesignRecommendation -ImageDataUrl $image.dataUrl -Audience $audienceMap[$audienceKey] -PrintPreference $printMap[$printKey]
    Send-Json -Context $Context -StatusCode 200 -Value @{
      fabricSummary = $recommendation.fabricSummary
      designs = @($recommendation.designs)
    }
  } catch {
    $status = if ($_.Exception.Message -like "Request bohat bari*") { 413 } elseif ($_.Exception.Message -like "JPG,*" -or $_.Exception.Message -like "Photo*") { 400 } else { 502 }
    Write-Warning "Design request failed: $($_.Exception.Message)"
    Send-Json -Context $Context -StatusCode $status -Value @{ error = $_.Exception.Message }
  }
}

function Handle-PreviewsRequest {
  param([System.Net.HttpListenerContext]$Context)

  if (-not $script:ApiKey) {
    Send-Json -Context $Context -StatusCode 503 -Value @{ error = "AI API key set nahi hai. .env file mein OPENAI_API_KEY add karke server dobara chalayen." }
    return
  }

  try {
    $requestData = Read-RequestData -Context $Context
    $image = Read-ImageRequest -RequestData $requestData
    $audienceMap = @{
      baby = @("Baby girl")
      woman = @("Adult woman")
      both = @("Baby girl", "Adult woman")
    }
    $audienceKey = [string]$requestData.audience
    if (-not $audienceMap.ContainsKey($audienceKey)) {
      Send-Json -Context $Context -StatusCode 400 -Value @{ error = "Baby girl, ladies, ya dono mein se ek option chunein." }
      return
    }

    $designs = @($requestData.designs)
    if ($designs.Count -ne 5) {
      Send-Json -Context $Context -StatusCode 400 -Value @{ error = "Pehle suit ke 5 design ideas generate karein." }
      return
    }

    $previews = @()
    $failures = @()
    for ($index = 0; $index -lt $designs.Count; $index++) {
      $design = $designs[$index]
      $isValidDesign = $true
      foreach ($key in @("name", "tailoringDetails", "stylingTip")) {
        if ([string]::IsNullOrWhiteSpace([string]$design.$key) -or ([string]$design.$key).Length -gt 1000) {
          $isValidDesign = $false
        }
      }

      if (-not $isValidDesign) {
        Send-Json -Context $Context -StatusCode 400 -Value @{ error = "Design ki details durust nahi hain. Dobara 5 design ideas banayein." }
        return
      }

      foreach ($audience in $audienceMap[$audienceKey]) {
        $label = if ($audience -eq "Baby girl") { "👧 Baby girl" } else { "👩 Ladies" }
        try {
          $previewImage = New-TryOnPreview -ImageDataUrl $image.dataUrl -Audience $audience -Design $design
          $previews += @{
            designIndex = $index
            designName = [string]$design.name
            label = "$label par design"
            imageDataUrl = $previewImage
          }
        } catch {
          Write-Warning ("Preview failed for design {0}, {1}: {2}" -f ($index + 1), $audience, $_.Exception.Message)
          $failures += @{
            designIndex = $index
            label = $label + " - " + [string]$design.name
            error = $_.Exception.Message
          }
        }
      }
    }

    $requestedCount = $designs.Count * $audienceMap[$audienceKey].Count
    if ($previews.Count -eq 0) {
      Send-Json -Context $Context -StatusCode 502 -Value @{
        error = "Koi bhi model preview generate nahi ho saka."
        requested = $requestedCount
        failures = $failures
      }
      return
    }

    $httpStatus = if ($failures.Count -gt 0) { 207 } else { 200 }
    Send-Json -Context $Context -StatusCode $httpStatus -Value @{
      previews = $previews
      failures = $failures
      requested = $requestedCount
    }
  } catch {
    $status = if ($_.Exception.Message -like "Request bohat bari*") { 413 } elseif ($_.Exception.Message -like "JPG,*" -or $_.Exception.Message -like "Photo*") { 400 } else { 502 }
    Write-Warning "Preview request failed: $($_.Exception.Message)"
    Send-Json -Context $Context -StatusCode $status -Value @{ error = $_.Exception.Message }
  }
}

Import-LocalEnvironment
$script:ApiKey = [Environment]::GetEnvironmentVariable("OPENAI_API_KEY", "Process")
$script:VisionModel = [Environment]::GetEnvironmentVariable("OPENAI_VISION_MODEL", "Process")
if (-not $script:VisionModel) {
  $script:VisionModel = "gpt-4.1-mini"
}
$script:ImageModel = [Environment]::GetEnvironmentVariable("OPENAI_IMAGE_MODEL", "Process")
if (-not $script:ImageModel) {
  $script:ImageModel = "gpt-image-2.6-sunburst"
}

$script:HttpClient = [System.Net.Http.HttpClient]::new()
$script:HttpClient.Timeout = [TimeSpan]::FromMinutes(5)
if ($script:ApiKey) {
  $script:HttpClient.DefaultRequestHeaders.Authorization = [System.Net.Http.Headers.AuthenticationHeaderValue]::new("Bearer", $script:ApiKey)
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:8765/")
$listener.Start()
Write-Host "StyleGhar is running at http://127.0.0.1:8765/"
if (-not $script:ApiKey) {
  Write-Warning "OPENAI_API_KEY is not set. Add it to .env before generating designs."
}

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    try {
      $path = $context.Request.Url.AbsolutePath
      if ($context.Request.HttpMethod -eq "GET" -and $path -in @("/", "/index.html")) {
        $html = [System.IO.File]::ReadAllBytes((Join-Path $PSScriptRoot "index.html"))
        $context.Response.StatusCode = 200
        $context.Response.ContentType = "text/html; charset=utf-8"
        $context.Response.ContentLength64 = $html.Length
        $context.Response.Headers["Cache-Control"] = "no-store"
        $context.Response.OutputStream.Write($html, 0, $html.Length)
        $context.Response.Close()
      } elseif ($context.Request.HttpMethod -eq "GET" -and $path -eq "/api/status") {
        Send-Json -Context $context -StatusCode 200 -Value @{ configured = [bool]$script:ApiKey }
      } elseif ($context.Request.HttpMethod -eq "POST" -and $path -eq "/api/designs") {
        Handle-DesignRequest -Context $context
      } elseif ($context.Request.HttpMethod -eq "POST" -and $path -eq "/api/previews") {
        Handle-PreviewsRequest -Context $context
      } elseif ($path -eq "/favicon.ico") {
        $context.Response.StatusCode = 204
        $context.Response.Close()
      } else {
        Send-Json -Context $context -StatusCode 404 -Value @{ error = "Page nahi mili." }
      }
    } catch {
      Write-Warning "Request failed: $($_.Exception.Message)"
      if ($context.Response.OutputStream.CanWrite) {
        try {
          Send-Json -Context $context -StatusCode 500 -Value @{ error = "Server mein masla hua. Server log check karke dobara try karein." }
        } catch {
          $context.Response.Abort()
        }
      }
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
  $script:HttpClient.Dispose()
}
