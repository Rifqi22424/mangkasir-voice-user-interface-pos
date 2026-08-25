import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { VoiceIntent } from '../../contants/voice';

export type VoiceState = {
  lastTranscript: string | null;
  lastIntent: VoiceIntent | null;
  lastError: string | null;
};

const initialState: VoiceState = {
  lastTranscript: null,
  lastIntent: null,
  lastError: null,
};

const voiceSlice = createSlice({
  name: 'voice',
  initialState,
  reducers: {
    setVoiceTranscript(state, action: PayloadAction<string>) {
      state.lastTranscript = action.payload;
    },
    setVoiceIntent(state, action: PayloadAction<VoiceIntent>) {
      state.lastIntent = action.payload;
    },
    setVoiceError(state, action: PayloadAction<string | null>) {
      state.lastError = action.payload;
    },
  },
});

export const { setVoiceTranscript, setVoiceIntent, setVoiceError } =
  voiceSlice.actions;

export default voiceSlice.reducer;
