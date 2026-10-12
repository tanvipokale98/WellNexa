# How the Three Models Work

This guide follows each signal from capture through inference and storage. For server startup commands, see [START_SERVERS.md](START_SERVERS.md).

## Shared Inference Flow

1. The browser sends a signal to the authenticated Express API.
2. Express checks the account preference for that signal and forwards the request to the local FastAPI service.
3. FastAPI validates the input, preprocesses it, and lazily loads the selected Hugging Face checkpoint on first use.
4. PyTorch runs inference on CUDA when available, otherwise CPU. Model inference is serialized by a lock.
5. The service returns model labels and confidence/probability values. Raw audio and image frames are not written to the database.

The default checkpoint IDs can be changed with `FACE_MODEL_ID`, `TEXT_MODEL_ID`, and `VOICE_MODEL_ID` in the Python service environment. The first inference downloads the checkpoint if it is not cached.

## 1. Face Expression

**Checkpoint:** `trpakov/vit-face-expression`  
**Task:** Seven-class facial-expression classification, trained on FER2013.

1. The user explicitly starts the optional camera check. The browser captures frames about every two seconds for up to 30 seconds, with a maximum of 15 frames.
2. Each JPEG frame is limited to 2 MB and 16 million pixels.
3. OpenCV's frontal-face Haar cascade detects faces. The largest detected face is cropped with 15% padding on each side.
4. The Hugging Face image processor prepares the crop for the ViT classifier. The model returns softmax scores for angry, disgust, fear, happy, neutral, sad, and surprise.
5. The browser averages each class score across successfully analyzed frames, normalizes the distribution, and displays the most likely expression.
6. The assessment stores the model ID, frame count, and averaged class distribution. It does not store the frames.

**Published benchmark:** The model card reports 71.16% test accuracy on FER2013. This is a dataset benchmark, not a measure of actual mood or mental health.

## 2. Written Reflection Emotion

**Checkpoint:** `j-hartmann/emotion-english-distilroberta-base`  
**Task:** Seven-class English text emotion classification.

1. The user writes an English reflection of 12-500 characters. Text analysis is enabled by default but can be disabled in Profile.
2. Express validates that the user's text preference is enabled and forwards the trimmed reflection to FastAPI.
3. The Hugging Face tokenizer truncates input to at most 256 model tokens.
4. DistilRoBERTa returns class logits. For this single-label checkpoint, the service applies softmax and ranks the classes.
5. The service returns the top five class scores, the top raw label, a broader app emotion category, and simple indicators. The seven checkpoint labels are anger, disgust, fear, joy, neutral, sadness, and surprise.
6. The reflection and model summary are stored with the assessment. The model's emotion result is shown separately from the overall wellness score.

**Published benchmark:** The model card reports 66% accuracy on its balanced held-out English text set. Performance can differ for short personal reflections or language unlike the training data.

## 3. Spoken Reflection Emotion

**Checkpoint:** `ehcalabres/wav2vec2-lg-xlsr-en-speech-emotion-recognition`  
**Task:** Eight-class English speech-emotion classification.

1. Voice analysis is optional and off by default. After the user chooses Record, the browser requests microphone permission and records up to 15 seconds. The UI requires at least two seconds before Stop is enabled.
2. The browser sends WebM, Ogg, WAV, or MP4 audio through Express. The API accepts at most 8 MB; the Python service independently limits decoded audio to 30 seconds.
3. PyAV decodes the audio, converts it to mono floating-point samples, and resamples it to 16 kHz. Clips shorter than two seconds are rejected.
4. The wav2vec2 feature extractor prepares the waveform. The classifier returns softmax scores for angry, calm, disgust, fearful, happy, neutral, sad, and surprised.
5. The UI shows the emotion estimate and class scores. The clip is not transcribed.
6. Only the model ID, prediction scores, estimated emotion, confidence, and duration are stored with the assessment. The audio itself is discarded after inference.

**Published benchmark:** The model card reports 82.23% accuracy on its RAVDESS evaluation set. RAVDESS contains acted speech, so this score should not be assumed for spontaneous speech or any individual recording.

## Combined Assessment and Limitations

- The face, text, and voice classifiers each describe their own signal; their confidence scores are not calibrated against one another.
- The overall WellNexa stress score remains a separate rule-based estimate from reflection wording and user-entered context. The emotion model predictions do not establish stress, mood, or a mental-health condition.
- Published accuracy values come from different datasets and test protocols, so they should not be compared as if they were measured on one common test set. The project tests validate the inference contracts and preprocessing; they do not reproduce these model-card benchmarks.
- All three checkpoints are English/research-oriented models and can misclassify. Do not use their outputs for clinical or high-stakes decisions.
