# Demo video script (under 3 minutes)

Record the browser at http://localhost:3000 in Chrome, with sound on, so the voices are heard.
Use a phone-sized window (Chrome DevTools device mode, or a narrow window).
Before recording, open the page once, allow the microphone, and clear old cases with
`docker compose down -v && docker compose up -d`.

| Time | On screen | You say or do |
| --- | --- | --- |
| 0:00–0:15 | Title card or the app's home screen | "Older Indians can't get through customer care: keypad menus, account numbers, hold queues, English or Hindi. Meri Taraf Se makes that call for them, in their own language." |
| 0:15–0:30 | Press the button | Say "Kannada". When asked your name, say a name. |
| 0:30–0:55 | Speak the problem | In Kannada: "ಸ್ವರ ಟೆಲಿಕಾಂ ನನ್ನಿಂದ 499 ರೂಪಾಯಿ ಎರಡು ಬಾರಿ ತೆಗೆದುಕೊಂಡಿದೆ" (Swara Telecom took 499 rupees from me twice). If it asks when, say "ನಿನ್ನೆ" (yesterday). It reads the case back in Kannada. Say "ಹೌದು" (yes). |
| 0:55–1:40 | The call screen | Let it ring, press the menu keys, play hold music. The company pushes back, then asks for an OTP. Point out: the assistant refuses and hands the call to you. Say anything (for example "ನಾನೇ ಮಾತಾಡ್ತಿದೀನಿ", "it's me speaking"). The company agrees. |
| 1:40–1:55 | The result | It says the reference number and date in Kannada. Say "ಇಲ್ಲ" (no) to "say it again?". |
| 1:55–2:25 | Second case, refusal path (optional, can be in Hindi) | Press the button: "बाज़ारकार्ट का ऑर्डर लौटाया, 1200 रुपये का रिफंड नहीं आया" (I returned a BazaarKart order and the ₹1200 refund hasn't come). Say "हाँ" (yes). The company refuses to talk to an AI. Say "शिकायत लिखो" (write a complaint), then "हाँ" (yes) to send. |
| 2:25–2:50 | Family view | Open Family view. Show the cases, the transcript and the complaint. Press "Simulate: due date passed" on the telecom case and show the drafted complaint waiting for approval. |
| 2:50–3:00 | Close | "Everything was done by voice. Nothing is sent without a yes, and it never touches an OTP." |

Tips:
- Speak, then pause; it stops listening two seconds after you stop talking.
- If recognition mishears in a noisy room, open http://localhost:3000/?type=1 to show a typing box as a backup (don't rely on it in the video; the brief is voice-first).
- To switch language, tap the language button at the top right.
