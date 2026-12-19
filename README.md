build the site based on the given image using HTML and CSS bootstraps and normal JavaScript and jQuery and fully mobile responsive.

Hey Claude, can you recommend tools and apps that are relevant for me?

First, figure out what I use every day. Then help me connect the tools I use, and point me to the Claude apps that fit what I do. Afterwards, give me ideas about what you can do with what you know about me.

## Demo logins

Built-in accounts (`js/store.js`) plus extra accounts loaded from `data/users.json`.
The JSON file is read when the site is served over http (e.g. `python3 -m http.server 8080`);
new emails are added to the browser's store once. Demo only: these passwords are public.

| Role | Email | Password | Source |
|---|---|---|---|
| Admin | admin@mndorganic.com | Admin@123 | built-in |
| Customer | demo@mndorganic.com | Demo@123 | built-in |
| Admin | manager@mndorganic.com | Manager@123 | data/users.json |
| Customer | ravi@example.com | Ravi@123 | data/users.json |
| Customer | sneha@example.com | Sneha@123 | data/users.json |
| Customer | arjun@example.com | Arjun@123 | data/users.json |
| Customer | priya@example.com | Priya@123 | data/users.json |

Every login, sign-up and logout is stored with its date-time (ISO format) in the browser
(`localStorage` key `mnd_db_v1`, field `logins`, last 500 kept). Admins can view it under
Dashboard → Logins and download it as JSON.
