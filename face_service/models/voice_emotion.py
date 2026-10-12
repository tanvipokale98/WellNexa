from typing import Any

import torch
from torch import nn
from transformers.modeling_outputs import SequenceClassifierOutput
from transformers.models.wav2vec2.modeling_wav2vec2 import Wav2Vec2Model, Wav2Vec2PreTrainedModel


class VoiceEmotionHead(nn.Module):
    def __init__(self, config: Any) -> None:
        super().__init__()
        self.dense = nn.Linear(config.hidden_size, config.hidden_size)
        self.dropout = nn.Dropout(config.final_dropout)
        self.output = nn.Linear(config.hidden_size, config.num_labels)

    def forward(self, features: torch.Tensor) -> torch.Tensor:
        features = self.dropout(features)
        features = torch.tanh(self.dense(features))
        features = self.dropout(features)
        return self.output(features)


class VoiceEmotionClassifier(Wav2Vec2PreTrainedModel):
    def __init__(self, config: Any) -> None:
        super().__init__(config)
        self.wav2vec2 = Wav2Vec2Model(config)
        self.classifier = VoiceEmotionHead(config)
        self.post_init()

    def forward(
        self,
        input_values: torch.Tensor,
        attention_mask: torch.Tensor | None = None,
    ) -> SequenceClassifierOutput:
        outputs = self.wav2vec2(input_values, attention_mask=attention_mask)
        pooled_features = outputs.last_hidden_state.mean(dim=1)
        logits = self.classifier(pooled_features)
        return SequenceClassifierOutput(logits=logits)