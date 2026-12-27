# Pictures of the product and photos

## Show the real product

If the product runs, show the product and not a drawing of it. A drawn copy of an app shows what the agent imagined, and it is out of date after the next change.

1. **Run it** and open the screens that explain it best. Use the project's own test data. If there is none, make believable data, not "Test 1".
2. **Take three kinds of pictures:** the main screen, one detail enlarged so that its text can be read, and the phone. At double size (`deviceScaleFactor: 2`), and in both themes if the page has both.
3. **Look at each picture before it goes on the page.** Nothing private is visible: names, emails, keys, addresses of computers, file paths, other people's data. If something is, change the data and take the picture again. Do not blur it.
4. **Use the picture as it is.** No drawn browser window or phone frame around it, no tilt. Cut it to the part that the text next to it speaks about.
5. **Keep the script that takes the pictures** in the project, so that they can be made again after a change.

A live part of the product is better than a picture, and a picture is better than a drawing. If the product does not run yet, draw it in detail and say in the report that it is a drawing. A drawing that explains an idea is always fine.

## Photos

- **Each photo proves something** from the text next to it: the size, the material, the place, the people who do the work. If the text loses nothing without the photo, take the photo away.
- **One photo is the lead and large,** the others have different sizes. A row of equal photos hides the best one.
- **Cut around the subject.** Set `object-position` for each photo; the center is right only by chance. A phone gets its own cut (`<picture>`), closer to the subject, not a thin strip of the wide one.
- **Text goes on the quiet part of a photo:** sky, wall, table. If there is no quiet part, the text stands next to the photo. No dark layer over the whole photo to save the text.
- **One set has one light:** the same time of day, warmth and contrast. If photos come from different places, correct them to one or use fewer.
- Use only photos that the project may use. Never show a stock or generated person as a real customer or a member of the team.
- `alt` says what the photo proves. A photo that is only decoration has an empty `alt`.
