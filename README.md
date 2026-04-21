# My IM@S Web

## Local Commands

- `npm install`
- `npm run server`
- `npm run build`
- `npm run timeline:edit`
- `npm run timeline:studio`

## First Version Scope

- Hexo-based personal site
- Bright red / yellow / white visual system
- Home page with a works timeline
- Blog section for later writing
- Click-to-upload image slots on the timeline
- Editable timeline intro and variable timeline node count

## Image Upload Note

The current timeline entry flow is local and file-backed:

- Preferred local web flow:
  - Run `npm run timeline:studio`
  - Open `http://127.0.0.1:4311`
  - Edit the timeline intro, then click a slot, choose an image, and save
  - Use the add/delete controls if you want to change the number of timeline nodes
  - The tool writes intro and node metadata into `source/_data/timeline.json`
  - The tool copies the image into `source/uploads/timeline/`

- Run `npm run timeline:edit`
- Pick a slot and update its text
- Optionally provide a local image path
- The script copies the image into `source/uploads/timeline/`
- The script writes metadata into `source/_data/timeline.json`

This matches the accepted project boundary: local content entry plus static assets and data files. It does not promise online persistent uploads after deployment.

The preferred local web flow is:

- Run `npm run timeline:studio`
- Run `npm run server`
- Open `/editor/` in the browser
- Edit the intro or pick a slot, choose an image, and save
- Add or delete nodes if you want to change the timeline length
- Drag the preview frame to decide which part of the image stays inside the fixed card
- The local studio writes the file into `source/uploads/timeline/`
- The same save action updates `source/_data/timeline.json`

This second version keeps timeline cards at a consistent size, lets you drag the visible crop area, and supports double-clicking the homepage image to view the full picture.
