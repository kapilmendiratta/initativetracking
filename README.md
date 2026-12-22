# Team Performance Tracker

A web app for managers to keep one running record of their team's work, for 1:1s, monthly progress, year-end evaluations, training and highlights for leadership.

- **Admin** creates managers and team members, assigns each team member to a manager, moves people between teams and deactivates accounts.
- **Team members** log activities, see their manager's comments, 1:1 notes and training recommendations, update training progress and see their yearly summary.
- **Managers** review activities, write 1:1 notes, recommend training, mark highlights, set ratings (private to them), and export a leadership report.

Built with Next.js (hosted on Vercel) and Supabase (database and logins).

Setup takes about 20 minutes and has four parts: Supabase, GitHub, Vercel, then first sign-in.

---

## 1. Set up Supabase (database and logins)

1. Go to <https://supabase.com>, sign in and click **New project**. Pick a name (for example `team-tracker`), set a database password (save it somewhere safe) and choose a region near your team. Wait for the project to finish setting up.
2. **Create the tables.** In the left menu open **SQL Editor**, click **New query**, open the file `supabase/migrations/0001_init.sql` from this folder, copy all of it, paste it in, and click **Run**. You should see "Success. No rows returned". Then do the same with `supabase/migrations/0002_usernames.sql` (it adds usernames for signing in) and `supabase/migrations/0003_bugs_and_critical_issues.sql` (it adds the Known bugs and Critical issues lists).
3. **Turn off public sign-up.** Only the admin should create logins. Open **Authentication > Sign In / Providers** and switch off **Allow new users to sign up**. Leave the **Email** provider on.
4. **Create your admin login.**
   1. Open **Authentication > Users**, click **Add user > Create new user**, enter your email and a password, tick **Auto Confirm User**, and click **Create user**.
   2. Go back to **SQL Editor > New query**, paste this, change the email, name and username to yours, and click **Run**:

      ```sql
      insert into public.profiles (id, email, full_name, role, username)
      select id, email, 'Your Name', 'admin', 'admin'
      from auth.users
      where email = 'you@example.com';
      ```

      It should say "Success. 1 row affected". If it says 0 rows, the email doesn't match the user you created.
5. **Copy your keys.** Open **Project Settings > API Keys** (on older projects: **Project Settings > API**). You need three values for step 3:
   - **Project URL** (for example `https://abcd1234.supabase.co`, also shown under **Project Settings > Data API**)
   - **Publishable key** (`sb_publishable_…`) or the legacy **anon public** key
   - **Secret key** (`sb_secret_…`) or the legacy **service_role** key. Keep this one secret: never paste it in chat, email or code.

## 2. Upload the code to GitHub

1. Unzip `team-tracker.zip`. You get a folder called `team-tracker`.
2. On <https://github.com> (signed in to your new account), click **+ > New repository**. Name it `team-tracker`, choose **Private**, leave every "Initialize" option unticked, and click **Create repository**.
3. On the empty repository page, click the link **uploading an existing file**.
4. Open the unzipped `team-tracker` folder, select **everything inside it** (not the folder itself), and drag it onto the GitHub page. Wait until every file is listed.
   - On a Mac, files starting with a dot (`.gitignore`, `.env.example`) are hidden. Press **Cmd + Shift + .** in Finder to show them so they get uploaded too. The app still works without them.
5. Click **Commit changes**.

Check that the repository's main page shows `package.json`, `README.md` and the `src` and `supabase` folders at the top level. If you see a single `team-tracker` folder instead, delete the repository and upload again, dragging the contents rather than the folder.

## 3. Deploy on Vercel

1. Sign in to <https://vercel.com> with your new account and connect it to your new GitHub account if asked.
2. Click **Add New… > Project**, find `team-tracker` and click **Import**.
3. Leave the framework as **Next.js**. Open **Environment Variables** and add these four:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase publishable (or anon) key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase secret (or service_role) key |
   | `NEXT_PUBLIC_SITE_URL` | Leave as `https://example.com` for now; you'll fix it in step 5 |

4. Click **Deploy** and wait about a minute. Vercel gives you an address such as `https://team-tracker-abc.vercel.app`.
5. **Point everything at that address.**
   - In Vercel: **Project > Settings > Environment Variables**, set `NEXT_PUBLIC_SITE_URL` to your Vercel address (no slash at the end), then **Deployments > ⋯ > Redeploy**.
   - In Supabase: **Authentication > URL Configuration**, set **Site URL** to the same address and add `https://YOUR-ADDRESS/auth/callback` under **Redirect URLs**.

## 4. First sign-in

1. Open your Vercel address and sign in with the admin username (for example `admin`) and the password from step 1.
2. Under **Add a person**, create each **manager** first. Everyone gets a username to sign in with; email is optional.
3. Then create each **team member** and choose who they report to.
4. Each time, the app shows a **temporary password once**. Send it to the person privately (for example in Teams chat, not in the same email as the link). They sign in and change it under **Account**.

If someone forgets their password, the admin can click **Reset password** next to their name to get a new temporary one.

The admin can also change anyone's name, job title, username or email with **Edit details**.

> **Upgrading an existing install to usernames:** run `supabase/migrations/0002_usernames.sql` once in the SQL Editor *before* uploading the new code. It gives everyone a username made from their email (anita.lee@company.com becomes `anita.lee`) and lists them at the end.

---

## Who can see what

| | Admin | Manager | Team member |
| --- | --- | --- | --- |
| Create logins, assign and move people | Yes | No | No |
| Activities | No | Their own team's | Their own |
| 1:1 notes | No | Write for own team | Read and comment |
| Training and recommendations | No | Write for own team | Read and update progress |
| Leadership highlights and report | No | Their own team's | Sees a ★ on their activity |
| Known bugs, critical issues | View, add, update, delete, give update rights to anyone | View, add, update, delete, give update rights to own team | View; add and update if given rights |
| Ratings | **No** | **Their own team's only** | **Never** |

These rules are enforced in the database itself (row level security), not just hidden on screen, so a team member can't reach ratings even with technical tricks. When a team member moves to a new manager, their past activities, 1:1 notes, training and ratings move with them and the old manager loses access. Deactivated people can't sign in, and their records are kept.

Team members can edit or delete an activity until their manager marks it **Reviewed**. Only reviewed activities can be marked as leadership highlights.

## Defaults you can change

These were chosen as placeholders. Each is a small edit to `src/lib/constants.ts`:

- **Activity categories:** Project delivery, Process improvement, Mentoring, Training, Recognition (`CATEGORIES`).
- **Rating scale:** 1 to 5, Needs improvement to Outstanding (`RATINGS`). Ratings can be set for the full year or per quarter.
- **Login:** username and password (usernames are looked up on the server; email is optional). Google or Microsoft sign-in can be added later in Supabase.
- **Admin and ratings:** the admin can't see ratings. To change this, the `ratings` policies in the SQL file need an `or public.is_admin()` added.

To change a file after the first upload: open it on GitHub, click the pencil icon, edit, and **Commit changes**. Vercel redeploys automatically in about a minute. For a set of updated files, use **Add file > Upload files** in the same folder and commit; files with the same name are replaced.

## Where things are

```
supabase/migrations/0001_init.sql   Database tables and access rules (run once in Supabase)
supabase/migrations/0002_usernames.sql  Usernames for sign-in (run once, after 0001)
supabase/migrations/0003_bugs_and_critical_issues.sql  Shared bug and critical issue lists (run once, after 0002)
src/lib/ops.ts                      Issue Type choices
src/app/bugs/, src/app/critical-issues/  The two shared lists
src/lib/constants.ts                Categories, rating scale and other lists
src/app/admin/                      Admin portal
src/app/team/                       Manager pages: team, member profile, leadership report
src/app/me/                         Team member pages: activities, feedback, yearly summary
src/app/login/, src/app/account/    Sign in, password reset, change password
src/proxy.ts                        Keeps people signed in and sends signed-out visitors to the login page
```

## Running it on your own computer (optional)

Needs Node.js 20.9 or newer.

```bash
cp .env.example .env.local    # then fill in the four values
npm install
npm run dev                   # open http://localhost:3000
```

## Exports

- **Leadership report:** choose a year and month range, then **Export to Excel** (a CSV file that opens in Excel) or **Export PDF** (opens the print dialog; choose "Save as PDF").
- **Yearly summary:** for each team member, from the **Year-end review** tab or the team member's own **Yearly summary** page, then **Export PDF**.

Ratings are never included in either export.
