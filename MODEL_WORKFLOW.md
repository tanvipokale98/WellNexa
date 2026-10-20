# Model Workflow

This document describes how WellNexa moves from user input to model inference, result aggregation, and assessment storage. It covers the shared pipeline used by the face, text, and voice checks, followed by a deeper explanation of each signal-specific model pipeline and the operational constraints that matter in production.

For startup and environment setup, see [START_SERVERS.md](START_SERVERS.md). For the broader service layout and app architecture, see [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. High-Level System View

WellNexa uses a three-part runtime model:

- Frontend: captures user reflections, images, and audio, and presents model outputs.
- Backend API: authenticates requests, validates settings, stores assessment records, and proxies requests to the Python inference service.
- Python inference service: loads model checkpoints, preprocesses raw inputs, runs inference, and returns compact prediction metadata.

The app is intentionally designed so that the model layer is separate from the assessment logic. The emotion model outputs are treated as signal estimates, while the final wellness score is a distinct, rule-based assessment based on reflection content and other user-provided context.

## 2. Shared Inference Flow

The model pipeline is consistent across all three signal types:

1. User input is captured in the browser.
2. The frontend sends the input through the authenticated Express API.
3. The backend checks whether that signal is enabled for the user and forwards it to the local Python service.
4. The Python service validates the request and performs preprocessing based on the specific modality.
5. The model is loaded lazily on first use and runs on CUDA if available, otherwise CPU.
6. The service returns normalized class scores or a single predicted label together with confidence and metadata.
7. The browser displays the result, while the database stores only the compact model summary and assessment metadata, not raw face frames or full audio.

Important operational details:

- Model checkpoints are configured with `FACE_MODEL_ID`, `TEXT_MODEL_ID`, and `VOICE_MODEL_ID` in the Python service environment.
- The first request for a model downloads the checkpoint if it is not already cached.
- Inference is serialized by a lock to avoid simultaneous GPU/CPU model loading or runaway concurrent requests.
- The system does not write raw media to the database; it stores only model metadata, compressed summary vectors, and the text reflection itself when relevant.

## 3. Assessment Lifecycle

A typical assessment works like this:

1. The user signs in and opens the assessment flow.
2. The assessment collects a written reflection, optional face capture, and optional voice recording based on the user profile preferences.
3. Each enabled signal is routed through the appropriate model path.
4. Each model returns a local prediction summary.
5. The backend stores the reflection plus a lightweight model summary for each active signal.
6. The overall wellness score is calculated from reflection wording and context, not from the model confidence values alone.
7. The frontend displays both the wellness score and the emotion-model outputs in a separate, clearly labeled view.

This separation matters because the project's goal is not to diagnose mood or mental health from a model alone. The user-facing score remains a wellness estimate shaped by the application logic and user-entered context.

## 4. Face Expression Model

### Purpose

The face model estimates a facial expression from a short sequence of still images captured from the webcam.

### Checkpoint

- `phamquiluan/ResidualMaskingNetwork`
- Default file: `onnx/resmasking_int8.onnx`
- Task: seven-class facial-expression classification with a Residual Masking Network FER checkpoint
- Dataset context: FER2013 facial-expression recognition

### Workflow

1. The user explicitly starts the optional camera check.
2. The browser captures frames at roughly two-second intervals for up to 30 seconds, with a maximum of 15 frames.
3. Each JPEG frame is constrained to a size limit to keep the system responsive and prevent large uploads.
4. OpenCV runs a frontal-face Haar cascade to detect faces in each frame.
5. The largest detected face is selected and cropped with padding to preserve the face region while reducing background noise.
6. The crop is converted to grayscale, resized to 224 x 224, replicated to three channels, and normalized for the ONNX model.
7. The Residual Masking Network emits logits that the service converts to a softmax score for each face class.
8. The browser averages the class scores across all successfully processed frames, normalizes the distribution, and selects the dominant expression.
9. The assessment stores the model ID, frame count, and averaged class distribution.

### Output classes

The face model outputs probabilities for:

- angry
- disgust
- fear
- happy
- neutral
- sad
- surprise

### Storage behavior

The app does not keep uploaded face frames. It keeps only:

- model identifier
- number of analyzed frames
- mean class distribution
- final predicted expression output

This preserves privacy while still allowing the UI to show the aggregated model summary later.

### Limitations

The published benchmark for this model is 74.14% single-model FER2013 accuracy, which is a dataset benchmark only. It is not equivalent to a measurement of a person's actual mood, stress, or mental health state. The model may misclassify due to lighting, occlusion, framing, camera quality, or non-typical expressions.

## 5. Written Reflection Emotion Model

### Purpose

The text model classifies the emotional tone of a written reflection in English.

### Checkpoint

- `j-hartmann/emotion-english-distilroberta-base`
- Task: seven-class English emotion classification
- Nature: single-label transformer classifier

### Workflow

1. The user writes a reflection between 12 and 500 characters.
2. Text analysis is enabled by default but can be disabled in the user's profile settings.
3. The backend validates that text analysis is enabled, trims the input, and sends it to the Python service.
4. The Hugging Face tokenizer prepares the text and enforces a maximum token window.
5. The DistilRoBERTa model emits logits for the emotion classes.
6. The service applies softmax to convert logits to probabilities and ranks the classes.
7. The app returns the top raw label, top class scores, a broader app emotion category, and simple indicators.
8. The reflection itself and the compact model summary are kept with the assessment record.

### Output classes

The text model covers:

- anger
- disgust
- fear
- joy
- neutral
- sadness
- surprise

### Storage behavior

The app stores:

- the original reflection text
- the model summary
- the top emotion result
- a broader high-level emotion category used by the app

This is intentionally separate from the overall wellness score so that users can see the model output without confusing it with a clinical or diagnostic judgment.

### Limitations

This model is trained on English text and is best suited for short, fairly standard text inputs. For short personal reflections or unusual phrasing, the model can drift from the intended emotion. The published benchmark is around 66% accuracy on its balanced held-out English test set; it is not a guarantee that any specific user reflection will be classified correctly. The model should never be used as a medical assessment.

## 6. Spoken Reflection Emotion Model

### Purpose

The voice model estimates emotion from spoken audio, allowing users to record a short voice reflection.

### Checkpoint

- `onnx-community/wav2vec2-emotion-recognition-ONNX` (default)
- Task: seven-class English speech emotion classification using a quantized Wav2Vec2-Base checkpoint
- Model weights: about 89.9 MB for the repository's Q4 ONNX file (`onnx/model_q4.onnx`), compared with about 378 MB for the unquantized Wav2Vec2-Base checkpoint and about 1.2 GB for the older multilingual checkpoint
- `VOICE_MODEL_ID` can override the default. The older `ehcalabres/wav2vec2-lg-xlsr-en-speech-emotion-recognition` checkpoint remains supported with its matching custom classifier head.

### Workflow

1. Voice analysis is optional and off by default.
2. The browser requests microphone permission and records audio for up to 15 seconds.
3. The UI requires at least two seconds of audio before stop is allowed.
4. The frontend sends the audio stream through the Express API in formats such as WebM, Ogg, WAV, or MP4.
5. The backend applies file-size checks, and the Python service enforces a maximum decoded-duration limit.
6. PyAV decodes the audio and converts it into mono floating-point samples.
7. The waveform is resampled to 16 kHz, which is the expected input format for the wav2vec2 model.
8. Clips shorter than two seconds are rejected.
9. The feature extractor prepares the waveform for inference.
10. The default English checkpoint is loaded using Transformers standard audio classification model. The older XLSR English checkpoint uses its matching custom dense -> tanh -> output head and strictly loads its `model.safetensors` weights.
11. Recordings up to four seconds are classified as one segment. Longer recordings are classified in overlapping four-second windows, and the service averages the per-window class distributions. This reduces the effect of treating a long reflection as one model input; it is not a claim that accuracy has improved.
12. The app shows the dominant predicted emotion, the averaged class scores, and the number of analyzed windows in the UI.
13. The audio is discarded after inference, while compact metadata is stored with the assessment.

### Output classes

The default voice checkpoint returns seven classes: angry, calm, disgust, fearful, happy, sad, and surprised. It is intended for English speech and does not transcribe words. If `VOICE_MODEL_ID` is overridden, the app uses whatever labels are provided by the selected SER checkpoint.

### Storage behavior

The app stores only metadata such as:

- model identifier
- predicted emotion
- confidence
- class distribution
- duration

The recorded audio is not kept after inference, which reduces privacy risk and keeps the database focused on model summaries rather than raw media.

### Limitations

Speech emotion recognition remains sensitive to microphone quality, noise, accent, and real-world speaking style. The selected model card reports 79.94% validation accuracy and 79.65% F1 on its combined acted-speech datasets; these are model-author-reported results, not a guarantee for natural user recordings. It estimates vocal-expression classes and is not a clinical or mental-health diagnosis. The app does not transcribe voice or use pitch as a separate emotion classifier; adding those signals would require labeled, representative recordings and held-out evaluation before their scores could be combined responsibly.

## 7. How Model Outputs Are Combined into the User Assessment

The application intentionally separates three layers:

- captured signal data
- model emotion estimate
- overall wellness score

The user-facing model report lists each available model's top class and returned score, then notes whether at least two models share a top class. It does not average confidence scores across models because they use different modalities and their scores are not calibrated against each other. Label agreement is a descriptive comparison, not evidence that the labels are correct.

The wellness score is computed separately using the application's reflection-wording rules and user-provided context. The face, text, and voice outputs do not increase or decrease that score.

Each saved assessment also gets a detailed explainability report. When `GEMINI_API_KEY` is configured, the Express backend sends available model labels and scores plus their comparison to Gemini for a plain-language overview. It does not send the reflection, raw face frames, audio, name, or workload/sleep context. If no key is configured or the API is unavailable, it creates a deterministic score-based overview instead. The full report is stored in the assessment row's `ai_report` JSON column and shown from the History detail view. Older assessments generate and save their report the first time they are opened.

This leads to a few important design principles:

- Face, text, and voice scores are not calibrated against each other.
- One signal should not be interpreted as a direct measure of stress or mental health.
- The app presents the model output as an estimate, not a diagnosis.

## 8. Performance and Runtime Notes

The model service is built to lazily load each checkpoint on first use. This keeps startup fast and avoids unnecessary memory use for models that are not enabled. When CUDA is available, model inference will run on GPU; otherwise the code falls back to CPU.

A lock ensures that one model is processed at a time when the service is under concurrent requests. This reduces errors during model loading and keeps inference behavior more predictable on machines with limited memory or compute capability.

The optional voice checkpoint is substantially heavier than the face and text checkpoints. It may require more disk space and RAM, and on CPU-only hardware it can be noticeably slower. This is one reason why voice analysis remains optional and off by default.

## 9. Safety and Responsible Use

The project is careful to position these inference results as supplementary analytics, not medical evidence.

Key constraints:

- the voice and text checkpoints are English-focused
- performance varies across users, languages, and real-world conditions
- the models can misclassify or underperform on short or unusual inputs
- the outputs are not calibrated for clinical decision-making
- none of the models are intended to diagnose or treat mental health conditions

For that reason, the app treats model outputs as contextual signals to support reflection and self-awareness, not as a substitute for professional judgment or care.

## 10. Summary

The model pipeline is straightforward but intentionally conservative:

- collect a signal from the user
- validate and preprocess it
- run a research model
- return a compact summary
- store only the summary, not the raw media
- keep the overall WellNexa wellness score separate from the model prediction
This structure helps preserve privacy, keeps the backend simple, and ensures the model outputs are presented as estimates rather than clinical claims.
