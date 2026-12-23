# Newton Arch-Angel

For students with several assignments who don't know which to start. Put them in, and it tells you which one comes first and why. Newton School students can also use it from the command line, where it reads their assignments for them.

**Try the ranking in your browser: https://sps-exe.github.io/newton-arch-angel/** (no account needed)

![A branch with numbered apples. The red apple, number 1, has landed on Isaac Newton, who says: Start with Sorting practice](docs/page.webp)

*The assignments shown are invented.*

## Why

A list of pending work shows what is due, but not what to do first. A small task due tonight and a big one due on Friday both want attention. This gives every assignment one score and shows the numbers behind it.

## What it does

On the web page:

- Names the assignment to start with, and drops its apple on Newton when the answer changes
- Shows the numbers behind the answer, and plays your work through twice: in its order, and with another assignment first, so you see what a wrong start costs
- Saves what you type in your browser, and lets you undo a removal

On the command line:

- Shows your progress and the three assignments to start with
- Lists what is due in the next 24 hours
- Lets you set the weight and difficulty of an assignment, or mark it finished
- Shows recent lectures from the same subject as an assignment
- Can ask Claude for short advice or a hint, if you add your own Anthropic API key

Everything except the AI advice works without a key.

## How the ranking works

```
score = weight ÷ difficulty ÷ days left
```

The highest score comes first. If two scores are equal, the earlier due date wins.

| Part | Where it comes from |
| --- | --- |
| Weight | The percent you set. Newton School does not send it, so 10 is used until you do |
| Difficulty | The number from 1 to 10 you set. Otherwise half the number of questions, rounded up, between 1 and 10. If the number of questions is unknown, 5 |
| Days left | Time until the due date, never less than 0.1. No due date counts as 30 days |

The score is a rule of thumb. When there is not enough time for everything, another order can lose less, and the page says so.

The comparison on the page counts 2 hours for each point of difficulty, without breaks.

![Two plans side by side. In Newton's order everything is on time. With Linked list debugging first, Sorting practice is late and 5% is lost](docs/compare.webp)

Finished and past due assignments are not ranked. When your progress reaches your target (85% unless you change it), assignments worth less than 5% are left out too.

Progress is 70% × the share of assignment questions you completed + 30% × the share of lectures you attended. It is not your GPA.

## Install

Needs [Node.js](https://nodejs.org) 22.13 or newer.

```bash
git clone https://github.com/sps-exe/newton-arch-angel.git
cd newton-arch-angel
npm install
npm run build
npm link
```

Try it with sample data first:

```bash
newton status --demo
```

To use your own assignments, you need a Newton School account and a Mac with Apple Silicon, because [Newton School's connector](https://www.npmjs.com/package/@newtonschool/newton-mcp) only runs there. Log in once with `newton auth`.

## Commands

| Command | What it does |
| --- | --- |
| `newton status` | Progress and the top three. Add `--all` for the full list, `--target 90` for another target |
| `newton today` | Work due in the next 24 hours |
| `newton hint <id>` | One assignment, its related lectures and an AI hint |
| `newton set <id> --weight 20 --difficulty 6` | Saves details Newton School does not send |
| `newton set <id> --done` | Stops ranking a finished assignment. `--no-done` brings it back |
| `newton auth` | Logs in to Newton School and saves your Anthropic key. `--forget-key` deletes the key |

`status`, `today` and `hint` accept `--demo`.

## Your data

- Assignments come through Newton School's own connector over the [Model Context Protocol](https://modelcontextprotocol.io). It handles the login, and this program never sees your password.
- With a key set, `status` sends your progress and top three assignments to Anthropic. `hint` sends the assignment's title and subject, and notes from up to three lectures. Without a key, nothing is sent there. Anthropic charges your account for each request.
- Your key is saved in a settings file in your user folder. The file is only lightly scrambled, so treat it as readable by anyone who can use your computer account. To avoid saving it, set `ANTHROPIC_API_KEY` instead.

## Development

| Folder | Purpose |
| --- | --- |
| `src/core/` | The ranking and the sample data, used by both the commands and the page |
| `src/cli/` | One file for each command |
| `src/mcp/` | The connection to Newton School, and the sample server behind `--demo` |
| `src/web/`, `public/` | The page. `build-page.js` joins it into one file, so a browser never mixes old and new files |

`npm test` builds everything and runs the tests. `npm run build` puts the page in `dist/page`. Tests also run before every deploy.

## Limits

- Newton School does not say which assignments you have finished, so you mark them yourself.
- It reads your primary course only, up to 50 assignments, and does not rank contests.
- The browser page saves only in the browser you use. It does not connect to Newton School.
- This is a personal project, not an official Newton School product.

## License

ISC. The font, Nunito, is under the SIL Open Font License.
