# E-Summit Next.js migration

## Install the files

1. Replace `app/page.tsx`, `app/globals.css`, and `app/layout.tsx` in your Next.js project with the files in this package.
2. Copy the complete `public/secret-pathways-assets/` directory from this package into your project's `public/` directory. It now includes:
   - `fonts.css` (the uploaded Onest font CSS with its embedded WOFF2 data)
   - `three.min.js` (the uploaded Three.js r149 library)
   - `esummit.js` (the migrated page animation / 3D scene script)
3. Also copy the original `foreground/` and `generated/` asset folders from your source project into `public/secret-pathways-assets/`, preserving their directory names and filenames. The ZIP does not contain those original image files because they were not provided as binary files.
4. Run `npm run dev` from the Next.js project directory and open `http://localhost:3000`.

## Expected public structure

```text
public/
  secret-pathways-assets/
    fonts.css
    three.min.js
    esummit.js
    foreground/
      png/
        ...original .webp files...
    generated/
      ...original .webp files...
```

The page loads `/secret-pathways-assets/three.min.js`, then `/secret-pathways-assets/esummit.js`; the layout loads `/secret-pathways-assets/fonts.css`. Keep these names and paths unchanged.
