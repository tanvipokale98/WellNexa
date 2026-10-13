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

- `ehcalabres/wav2vec2-lg-xlsr-en-speech-emotion-recognition`
- Task: eight-class speech emotion recognition with a larger Wav2Vec2/XLSR-based classifier
- Audio language context: English speech emotion classification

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
10. The model outputs softmax scores for each speech-emotion class.
11. The app shows the dominant predicted emotion and the class scores in the UI.
12. The audio is discarded after inference, while compact metadata is stored with the assessment.

### Output classes

The default voice checkpoint covers angry, calm, disgust, fearful, happy, neutral, sad, and surprised. If `VOICE_MODEL_ID` is overridden, the app uses whatever labels are provided by the selected SER checkpoint.

### Storage behavior

The app stores only metadata such as:

- model identifier
- predicted emotion
- confidence
- class distribution
- duration

The recorded audio is not kept after inference, which reduces privacy risk and keeps the database focused on model summaries rather than raw media.

### Limitations

Speech emotion recognition remains sensitive to microphone quality, noise, accent, and real-world speaking style. The default checkpoint reports 82.23% evaluation accuracy on its model card, but that benchmark should not be treated as a guarantee for any individual voice sample or interpreted as a clinical or mental-health diagnosis.

## 7. How Model Outputs Are Combined into the User Assessment

The application intentionally separates three layers:

- captured signal data
- model emotion estimate
- overall wellness score

The model outputs help contextualize the reflection but do not define the assessment outcome by themselves. The wellness score is computed in a separate rule-based way from the user’s reflection wording and other assessment fields. In other words, the emotion models are supplemental signals, not the authoritive decision layer.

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

- all checkpoints are research-oriented and English-focused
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
