# Recall

A private, mobile-first answer-key quiz app. Run it from a local web server:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Android

This project is a private installable web app, not an APK. To install it from Chrome on Android, serve the static files from a private HTTPS address, open that address on your phone, and use Chrome's **Install app** / **Add to Home screen** menu. After the first visit, the app shell is cached for offline use. OCR still needs a connection the first time its engine is downloaded.

An APK could not be built in this environment: Java/JDK, Gradle, Android SDK/ADB, Node/npm, and the .NET SDK are not installed. No app-store publishing is involved or required.

## Privacy and demo mode

There is no account, backend, or configured AI service. Quizzes, answers, and progress are stored in this browser's local storage and do not sync. Uploaded images are processed in the browser and are not saved. When image OCR is requested, the app downloads the Tesseract.js engine and English language data; the image itself is not sent to that service. OCR needs a network connection the first time.

Question parsing and distractor generation are local demo helpers, not AI. Distractors are drawn from other answers in the key and simple fallback patterns. Review and edit every question and choice before saving.

## Answer-key formats

Use one of these formats:

```text
Q: What is the powerhouse of the cell?
A: Mitochondria

What process do plants use to make food? | Photosynthesis
```

If you only have question numbers and the answer key, choose **Number + answer only** and enter:

```text
1 | Mitochondria
2 | Photosynthesis
```

The quiz will show “What is the correct answer to question 1?” with four answer choices.

The app stores generated quizzes and per-question progress in `localStorage` on the current browser and device.
