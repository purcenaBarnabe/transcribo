export type Locale = "en" | "pt";

const en = {
  replaceEdits:
    "Replace your edited transcript when the new transcription finishes?",
  keepFile: (name: string) => `Keep ${name}`,
  title: "Recording transcription",
  description:
    "Transcribe hearings, statements, and other audio or video recordings with speaker separation.",
  skip: "Skip to content",
  interfaceLanguage: "Interface language",
  creator: "Made by Purcena",
  guide: "Instructions",
  guideSteps: [
    "Choose a file or record the audio here, up to two hours long.",
    "On first use, confirm the model download.",
    "Review the speaker turns and download the transcript as a text file.",
  ],
  privacy: "Privacy",
  private:
    "The browser downloads the models, then processes the recording and transcript on this device. Your recording and transcript stay on your device.",
  faq: "Frequently asked questions",
  questions: [
    {
      question: "Which languages can I transcribe?",
      answer:
        "Transcribo supports Brazilian Portuguese and English. Select the language spoken in the recording or let Transcribo detect it automatically.",
    },
    {
      question: "Can I transcribe offline?",
      answer:
        "Yes. After the app and models have downloaded, you can transcribe offline in the same browser as long as the files stay in its cache.",
    },
    {
      question: "How does Transcribo separate speakers?",
      answer:
        "Transcribo estimates who is speaking and divides the transcript into timestamped turns. You can replay each turn and correct its text or speaker.",
    },
    {
      question: "Which files can I transcribe?",
      answer:
        "Choose an audio or video file your browser can open, such as MP3, WAV, M4A, MP4, or WebM. WhatsApp voice messages work too. You can also record with this device’s microphone. Each recording can be up to two hours long and 512 MB.",
    },
    {
      question: "Can I edit and download the transcript?",
      answer:
        "Yes. You can correct the text and speaker for each turn, then copy the transcript or download it as a TXT file with timestamps and speaker names.",
    },
  ],
  source: "Source code",
  recordingDetails: "Recording details",
  file: "Audio or video file",
  choose: "Choose file",
  drop: "or drop the file here",
  supported: "MP3, WAV, M4A, MP4, WebM and other formats. Up to 512 MB.",
  replace: "Change file",
  record: "Record audio",
  recording: "Recording",
  recordingPaused: "Paused",
  recordingFile: "recording",
  pauseRecording: "Pause",
  resumeRecording: "Resume",
  finishRecording: "Finish",
  discardRecording: "Discard",
  confirmDiscard: "Discard this recording?",
  saveRecording: "Save recording",
  replaceRecording:
    "This recording exists only in this tab and hasn’t been saved. Replace it anyway?",
  language: "Spoken language",
  auto: "Detect automatically",
  english: "English",
  portuguese: "Portuguese (Brazil)",
  verify: "Check with a second model",
  verifyHint: "Highlights differences in wording for you to review.",
  speakers: "Number of speakers",
  speakerCount: (count: number) =>
    count === 1 ? "1 speaker" : `${count} speakers`,
  options: "Options",
  fastSpeakers: "Faster speaker detection",
  fastSpeakersHint:
    "Uses fewer analysis windows. Check labels on short replies.",
  model: "Transcription model",
  automatic: "Automatic",
  mobileModel: "Lightweight",
  accurateModel: "High accuracy",
  modelHint: "High accuracy uses more memory and may take longer.",
  transcribe: "Transcribe",
  cancel: "Cancel",
  progressStep: (step: number, total: number) => `Step ${step} of ${total}`,
  stepReading: "Reading",
  stepTranscription: "Transcription",
  stepSpeakers: "Speakers",
  stepWording: "Wording check",
  downloadProgress: "Model download",
  transcriptionProgress: "Speech recognition progress",
  screenAwake: "The screen will stay on while this tab is in view.",
  keepScreenAwake: "Keep the screen on and this tab in view.",
  ready: "Models available in this browser.",
  setupTitle: "Download transcription models",
  setupText: (amount: string) =>
    `About ${amount}. Your browser keeps the models for future recordings.`,
  downloadStart: "Download and transcribe",
  decode: "Reading the recording",
  loadingWhisper: "Preparing Whisper",
  loadingParakeet: "Preparing Parakeet",
  loadingSpeakers: "Preparing speaker detection",
  transcribing: "Transcribing",
  detecting: "Detecting speakers",
  verifying: "Checking wording",
  errorType: "Choose an audio or video file.",
  errorSize: "Choose a recording under 512 MB.",
  errorMicrophone:
    "The microphone couldn’t be used. Check whether another app is using it.",
  errorMicrophoneBlocked:
    "The browser blocked the microphone. Allow it in the site permissions and try again.",
  errorMicrophoneMissing: "No microphone was found on this device.",
  errorDecode:
    "This recording couldn’t be read. Try an MP3, M4A, WAV, MP4, or WebM file.",
  errorDuration: "Choose a recording up to two hours long.",
  errorTranscription:
    "Transcription stopped. Check your connection for model downloads or try a shorter recording.",
  errorRead:
    "The browser couldn’t start transcription. Try reopening the page.",
  noSpeech: "No speech was detected in this recording.",
  transcript: "Transcript",
  recordingLabel: "Recording",
  statusLabel: "Status",
  speakersLabel: "Speakers",
  complete: "Transcription complete",
  howToStart:
    "You can read, listen and correct the text while speakers are being detected.",
  howToReview:
    "Use the time to listen, the name to change the speaker and the text to correct it.",
  howToPause: "Esc plays or pauses.",
  check: "Check",
  checkPassage: "Check this passage",
  checkingPassage: "Checking passage…",
  sameWording: "The second model returned the same wording.",
  noPassageWords: "The second model found no words in this passage.",
  downloadPassageModel:
    "Check this passage with a local second model? Its first download is about 409 MB.",
  interruptedDraft: "Draft transcript · speaker labeling incomplete",
  draft: "Draft transcript · speakers pending",
  transcriptView: "Transcript view",
  fullText: "Full text",
  reviewTurns: "By speaker",
  suggestedSpeakers: "Check suggested names and roles against the recording.",
  copy: "Copy",
  copied: "Copied",
  copyError: "Couldn’t copy. Download the transcript to save it.",
  download: "Download text",
  speaker: "Speaker",
  judge: "Judge",
  renameSpeaker: "Name in every turn",
  assignSpeaker: "Speaker of this turn only",
  unassigned: "Unassigned",
  overlap: "Overlapping speech",
  alternative: "Second model",
  useAlternative: "Accept",
  dismissAlternative: "Reject",
  recordingPlayer: "Recording playback",
  play: "Play",
  pause: "Pause",
  back: "Back 5 seconds",
  position: "Position in the recording",
  positionOf: (time: string, total: string) => `${time} of ${total}`,
  speed: "Playback speed",
  replay: "Play from",
  speakerWarning:
    "Speaker detection was unavailable. You can assign speakers while editing.",
  verificationWarning:
    "The second model was unavailable. The transcript uses the first pass.",
  manualSpeaker: "Add speaker",
};

type Copy = typeof en;

const pt: Copy = {
  replaceEdits:
    "Substituir a transcrição editada quando a nova transcrição terminar?",
  keepFile: (name) => `Manter ${name}`,
  title: "Transcrição de gravações",
  description:
    "Transcreva audiências, depoimentos e outras gravações de áudio ou vídeo com separação por locutor.",
  skip: "Ir para o conteúdo",
  interfaceLanguage: "Idioma da interface",
  creator: "Feito Por Purcena",
  guide: "Orientações",
  guideSteps: [
    "Escolha um arquivo ou grave o áudio aqui, com até duas horas.",
    "No primeiro uso, confirme o download dos modelos.",
    "Revise as falas e baixe a transcrição em formato TXT.",
  ],
  privacy: "Privacidade",
  private:
    "O navegador baixa os modelos e processa a gravação neste dispositivo. O áudio e a transcrição ficam no seu dispositivo.",
  faq: "Perguntas frequentes",
  questions: [
    {
      question: "Quais idiomas posso transcrever?",
      answer:
        "O Transcribo transcreve gravações em português do Brasil e em inglês. Você pode escolher o idioma da gravação ou usar a detecção automática.",
    },
    {
      question: "Posso transcrever sem internet?",
      answer:
        "Sim. Depois de baixar o aplicativo e os modelos, você pode transcrever sem internet no mesmo navegador enquanto os arquivos estiverem no cache.",
    },
    {
      question: "Como o Transcribo separa as falas?",
      answer:
        "O Transcribo estima quem está falando e separa o texto em trechos com o horário de início de cada fala. Você pode ouvir cada trecho e corrigir o texto ou o locutor.",
    },
    {
      question: "Quais arquivos posso transcrever?",
      answer:
        "Escolha um arquivo de áudio ou vídeo que seu navegador consiga abrir, como MP3, WAV, M4A, MP4 ou WebM. Áudios do WhatsApp também funcionam. Você também pode gravar com o microfone deste dispositivo. Cada gravação pode ter até duas horas e 512 MB.",
    },
    {
      question: "Posso editar e baixar a transcrição?",
      answer:
        "Sim. Você pode corrigir o texto e o locutor de cada fala, depois copiar a transcrição ou baixar um arquivo TXT com os horários e nomes dos locutores.",
    },
  ],
  source: "Código-fonte",
  recordingDetails: "Dados da gravação",
  file: "Arquivo de áudio ou vídeo",
  choose: "Escolher arquivo",
  drop: "ou solte o arquivo aqui",
  supported: "MP3, WAV, M4A, MP4, WebM e outros formatos. Até 512 MB.",
  replace: "Trocar arquivo",
  record: "Gravar áudio",
  recording: "Gravando",
  recordingPaused: "Em pausa",
  recordingFile: "gravacao",
  pauseRecording: "Pausar",
  resumeRecording: "Retomar",
  finishRecording: "Concluir",
  discardRecording: "Descartar",
  confirmDiscard: "Descartar esta gravação?",
  saveRecording: "Salvar gravação",
  replaceRecording:
    "Esta gravação só existe nesta aba e ainda não foi salva. Substituir mesmo assim?",
  language: "Idioma da fala",
  auto: "Detectar automaticamente",
  english: "Inglês",
  portuguese: "Português (Brasil)",
  verify: "Conferir com um segundo modelo",
  verifyHint: "Destaca diferenças de texto para você revisar.",
  speakers: "Número de locutores",
  speakerCount: (count: number) =>
    count === 1 ? "1 locutor" : `${count} locutores`,
  options: "Opções",
  fastSpeakers: "Detecção rápida de locutores",
  fastSpeakersHint:
    "Usa menos janelas de análise. Confira os locutores das respostas curtas.",
  model: "Modelo de transcrição",
  automatic: "Automático",
  mobileModel: "Leve",
  accurateModel: "Alta precisão",
  modelHint: "Alta precisão usa mais memória e pode demorar mais.",
  transcribe: "Transcrever",
  cancel: "Cancelar",
  progressStep: (step, total) => `Etapa ${step} de ${total}`,
  stepReading: "Leitura",
  stepTranscription: "Transcrição",
  stepSpeakers: "Locutores",
  stepWording: "Conferência",
  downloadProgress: "Download dos modelos",
  transcriptionProgress: "Progresso do reconhecimento de fala",
  screenAwake: "A tela ficará ligada enquanto esta aba estiver visível.",
  keepScreenAwake: "Mantenha a tela ligada e esta aba visível.",
  ready: "Modelos disponíveis neste navegador.",
  setupTitle: "Baixar modelos de transcrição",
  setupText: (amount) =>
    `Cerca de ${amount}. Seu navegador guarda os modelos para outras gravações.`,
  downloadStart: "Baixar e transcrever",
  decode: "Lendo a gravação",
  loadingWhisper: "Preparando o Whisper",
  loadingParakeet: "Preparando o Parakeet",
  loadingSpeakers: "Preparando a detecção de locutores",
  transcribing: "Transcrevendo",
  detecting: "Detectando locutores",
  verifying: "Conferindo a transcrição",
  errorType: "Escolha um arquivo de áudio ou vídeo.",
  errorSize: "Escolha uma gravação com menos de 512 MB.",
  errorMicrophone:
    "Não foi possível usar o microfone. Verifique se ele está em uso em outro aplicativo.",
  errorMicrophoneBlocked:
    "O navegador bloqueou o microfone. Libere o acesso nas permissões do site e tente de novo.",
  errorMicrophoneMissing: "Nenhum microfone foi encontrado neste dispositivo.",
  errorDecode:
    "Não foi possível ler a gravação. Tente um arquivo MP3, M4A, WAV, MP4 ou WebM.",
  errorDuration: "Escolha uma gravação de até duas horas.",
  errorTranscription:
    "A transcrição parou. Verifique a conexão para baixar os modelos ou tente uma gravação mais curta.",
  errorRead:
    "O navegador não conseguiu iniciar a transcrição. Tente reabrir a página.",
  noSpeech: "Nenhuma fala foi detectada nesta gravação.",
  transcript: "Transcrição",
  recordingLabel: "Gravação",
  statusLabel: "Situação",
  speakersLabel: "Locutores",
  complete: "Transcrição concluída",
  howToStart:
    "Você já pode ler, ouvir e corrigir o texto enquanto os locutores são detectados.",
  howToReview:
    "Use o horário para ouvir, o nome para trocar o locutor e o texto para corrigir.",
  howToPause: "Esc reproduz ou pausa.",
  check: "Conferir",
  checkPassage: "Conferir este trecho",
  checkingPassage: "Conferindo trecho…",
  sameWording: "O segundo modelo retornou o mesmo texto.",
  noPassageWords: "O segundo modelo não encontrou palavras neste trecho.",
  downloadPassageModel:
    "Conferir este trecho com um segundo modelo local? O primeiro download é de aproximadamente 409 MB.",
  interruptedDraft:
    "Transcrição preliminar · identificação dos locutores incompleta",
  draft: "Transcrição preliminar · locutores pendentes",
  transcriptView: "Visualização da transcrição",
  fullText: "Texto integral",
  reviewTurns: "Por fala",
  suggestedSpeakers: "Confira os nomes e cargos sugeridos na gravação.",
  copy: "Copiar",
  copied: "Copiado",
  copyError: "Não foi possível copiar. Baixe a transcrição para salvá-la.",
  download: "Baixar texto",
  speaker: "Locutor",
  judge: "Juízo",
  renameSpeaker: "Nome em todas as falas",
  assignSpeaker: "Locutor só desta fala",
  unassigned: "Sem locutor",
  overlap: "Falas sobrepostas",
  alternative: "Segundo modelo",
  useAlternative: "Aceitar",
  dismissAlternative: "Rejeitar",
  recordingPlayer: "Reprodução da gravação",
  play: "Reproduzir",
  pause: "Pausar",
  back: "Voltar 5 segundos",
  position: "Posição na gravação",
  positionOf: (time, total) => `${time} de ${total}`,
  speed: "Velocidade de reprodução",
  replay: "Reproduzir a partir de",
  speakerWarning:
    "A detecção de locutores falhou. Você pode atribuir locutores ao editar.",
  verificationWarning:
    "O segundo modelo não ficou disponível. A transcrição usa a primeira versão.",
  manualSpeaker: "Adicionar locutor",
};

export const translations = { en, pt };
export type { Copy };
