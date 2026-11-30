# Meri Taraf Se ("on my behalf")

A voice assistant that phones customer care for older Indians who cannot get through a helpline on their own.

Saroja, 68, lives alone in Mysuru. Her phone company charged her ₹499 twice. To get it back she would have to press 1 for a language, key in her number, wait on hold and argue in English or Hindi, when she thinks in Kannada. Today she waits for her son to do it.

With Meri Taraf Se she presses one button and says what went wrong, in Kannada, Hindi or English. The assistant reads the problem back, calls the company, gets through the menu, waits on hold, makes the case, and tells her the result in her language. If the company asks for an OTP, the assistant never answers; it hands the call to her. If the company refuses, it drafts a written complaint and sends it only after she or her family says yes. Her family sees every case in a family view.

Theme: **Everyday access for all**.

## Run it

```bash
npm install && npm start      # Node 20 or newer
```

Open <http://localhost:3000> in **Chrome or Edge** and allow the microphone.

The live demo needs a brain, and finds one by itself:

- **Claude Code** installed and logged in on this machine: it is used automatically (Sonnet). Nothing to configure.
- **Or** set `ANTHROPIC_API_KEY` (in `.env` or the environment) to use the Claude API (Sonnet).
- **Neither**: the page shows the scripted demo instead, which needs no keys.

With Docker (`docker compose up --build`, port 3000) there is no Claude Code inside the container, so set `ANTHROPIC_API_KEY` for the live demo; without it the scripted demo is shown.

### Optional settings

Copy `.env.example` to `.env` to set them. Everything starts without it.

| Variable | What it does |
| --- | --- |
| `ANTHROPIC_API_KEY` | The live demo runs on the Claude API (Sonnet). Also lets the scripted demo understand free speech. |
| `LLM_PROVIDER` | `auto` (default), `anthropic`, `claude-code` or `none`. |
| `CLAUDE_MODEL`, `CLAUDE_CODE_MODEL` | Model for the API (default `claude-sonnet-5-5`) and for Claude Code (default `sonnet`). |
| `ELEVENLABS_API_KEY` | Natural voices from ElevenLabs, generated as each line is spoken (Kannada on Eleven v4 Turbo, Hindi and English on Flash v2.5), cached per sentence. Pick "ElevenLabs" under Voices; otherwise the browser's own voices speak. `ELEVEN_LABS_API_KEY` also works. |
| `ELEVENLABS_VOICE_ASSISTANT`, `ELEVENLABS_VOICE_SUPPORT`, `ELEVENLABS_VOICE_CUSTOMER` | Optional ElevenLabs voice IDs. |
| `PORT` | Server port. Default `3000`. |

## The live demo

Settings on the left, the conversation in a phone on the right. Every line is written by Claude as the conversation happens, and spoken as soon as it arrives.

1. **Language**: Kannada, Hindi or English.
2. **What went wrong**: charged twice (telecom), refund not received (online shop), unexpected charge (bank), or a failed UPI payment (bank).
3. **The customer**: *AI plays the customer*, with a persona (confident and can read an OTP; hesitant with no English and no idea what an OTP is; talkative and wandering), or *I'll speak* and talk to it yourself (typing also works).
4. **The company's agent**: a persona (friendly; by the book and insists on an OTP; impatient; won't talk to an AI), and whether they **approve or reject** the refund in the end.
5. **Voices**: the browser's own, or ElevenLabs.

What happens, all generated live:

- The assistant talks with the customer in their language, asks one thing at a time, never guesses, and reads the problem back.
- It phones the company and speaks to the agent in English, says it is an AI, and states the case.
- If the agent wants an OTP, the assistant never passes it on (a code-level guard also blocks it); it connects the customer to say it themselves. If the agent will not talk to an AI, it connects the customer and keeps interpreting.
- After the call it tells the customer the result. On a rejection it offers a complaint letter, which Claude drafts and which is sent only after a clear yes.
- Claude writes a summary for the family, shown on the left and saved to the family view.

Try it in the terminal, text only: `node scripts/sim-cli.js hi double_charge hesitant by_the_book negative`.

## The scripted demo

`/classic.html` is the original scripted version (no LLM needed). It is also what the page shows when no brain is available.

The three helplines are simulated, with fictional companies, so every path can be shown:

| Company | What happens on the call |
| --- | --- |
| Nidhi Bank | Helpful. Asks which branch, which only the customer knows, so the assistant asks you. Then agrees to a refund. |
| Swara Telecom | Pushes back once, then asks for an OTP. The assistant refuses to share it and connects you. Then agrees. |
| BazaarKart | Refuses to talk to an AI. You choose: connect yourself, try later, or write a complaint. Refuses the refund. |

In the family view, **Simulate: due date passed** drafts a complaint to the grievance officer, which is sent only after **Approve and send**.

### Spoken commands, at any moment

"stop", "repeat", "yes", "no", in all three languages ("ನಿಲ್ಲಿಸಿ", "ಮತ್ತೆ ಹೇಳಿ", "रुको", "फिर से" ...).

### When things go wrong

| Situation | What the assistant does |
| --- | --- |
| Nothing heard for 8 seconds | Asks once more, then waits for the button |
| A detail not understood | Says what it did understand, asks only for the missing part, never guesses |
| Microphone blocked or unsupported | Says how to allow it; Yes and No buttons still work |
| No voice installed for the language | Speaks English, keeps the screen in the chosen language |
| Helpline asks for OTP, PIN or password | Refuses and connects the account holder |
| Helpline asks something it does not know | Asks the account holder, then continues |
| Helpline refuses an AI caller | Offers to connect, try later, or write a complaint |
| Refund refused | Explains why and offers a written complaint |
| "Stop" | Ends everything, saves the case, confirms aloud |

### For demos and testing

- `?type=1` adds a text box next to the microphone, for a noisy room.
- `?test=1` uses typed input only, mutes the voice and shortens the hold music (used by automated tests).

## How it works

```
Browser (public/)                          Server (server.js, lib/)
  speech.js   listen + speak                 intake.js    one question at a time, read-back
  app.js      the conversation               extract.js   rules for kn / hi / en, no guessing
  audio.js    ring, keypad tones, hold       llm.js       Claude, only if a key is set
  family.js   family view                    call.js      simulated helplines, OTP guard
  i18n.js     every sentence in 3 languages  complaint.js grievance letter
                                             tts.js       ElevenLabs voices, cached (optional)
                                             store.js     cases in data/cases.json
```

- Speech recognition is the browser's own. Speaking uses ElevenLabs through the server (`lib/tts.js`, `POST /api/tts`) when a key is set, and the browser's own voices otherwise, so the prototype runs at no cost without keys. `public/speech.js` is the only browser file that knows where voices come from.
- The assistant always says it is an AI. It never repeats digits after a secret is asked for (`guardSecrets` in `lib/call.js`).
- Nothing is sent in writing without a clear yes; anything unclear counts as no.

## Tests

```bash
npm test
```

Covers the speech rules in three languages, the intake questions, each helpline script, the OTP guard and the complaint letter.

## Not in this prototype

Real phone calls (the production version would use a telephony provider such as Exotel or Plivo), real company integrations, and accounts. Company names are fictional.
