# StyleGhar

StyleGhar is a simple, browser-only design gallery. Upload a fabric photo, then display five outfit ideas with a separate local image for each design.

## Add design photos

Put these image files in the same folder as `index.html`:

- `design1.jpg` — Classic Shalwar Kameez
- `design2.jpg` — Frock Full Gher
- `design3.jpg` — Koti Style
- `design4.jpg` — China Top + Trouser
- `design5.jpg` — Angrakha Party Dress

Then open `index.html` in a browser. If a design photo is missing, its card shows the expected filename. The uploaded fabric photo is not reused as a fake design preview.

The fabric photo is sent to OpenAI after upload and your confirmation. Five generated images are requested for one model type and ten for both; OpenAI API usage may incur charges. Preview images are concepts and cannot guarantee the exact result of stitching.
