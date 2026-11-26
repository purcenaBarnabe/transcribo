export type Locale = "en" | "pt";

const en = {
  title: "Recording transcription",
  description:
    "Transcribe hearings, statements, and other audio or video recordings with speaker separation.",
  skip: "Skip to content",
  interfaceLanguage: "Interface language",
  creator: "Made by Purcena",
  guide: "Instructions",
  guideSteps: [
    "Select a recording up to two hours long.",
    "On first use, confirm the model download.",
    "Review the speaker turns and download the transcript as a text file.",
  ],
  privacy: "Privacy",
  private: "The browser processes the recording and transcript on this device.",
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
  ],
  source: "Source code",
  recordingDetails: "Recording details",
  file: "Audio or video file",
  choose: "Choose file",
  drop: "or drop the file here",
  supported: "MP3, WAV, M4A, MP4, WebM and other formats. Up to 512 MB.",
  replace: "Change file",
  language: "Spoken language",
  auto: "Detect automatically",
  english: "English",
  portuguese: "Portuguese (Brazil)",
  verify: "Check with a second model",
  verifyHint: "Highlights differences in wording for you to review.",
  speakers: "Number of speakers",
  detect: "Detect automatically",
  options: "Options",
  transcribe: "Transcribe",
  cancel: "Cancel",
  busy: "Working on your recording",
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
  errorDecode:
    "This recording couldn’t be read. Try an MP3, M4A, WAV, MP4, or WebM file.",
  errorDuration: "Choose a recording up to two hours long.",
  errorTranscription:
    "Transcription stopped. Check your connection for model downloads or try a shorter recording.",
  errorRead:
    "The browser couldn’t start transcription. Try reopening the page.",
  noSpeech: "No speech was detected in this recording.",
  transcript: "Transcript",
  transcriptView: "Transcript view",
  fullText: "Full text",
  reviewTurns: "Review speaker turns",
  suggestedSpeakers: "Check suggested names and roles against the recording.",
  copy: "Copy",
  copied: "Copied",
  copyError: "Couldn’t copy. Download the transcript to save it.",
  download: "Download text",
  speaker: "Speaker",
  judge: "Judge",
  rename: "Edit speaker names",
  unassigned: "Unassigned",
  overlap: "Overlapping speech",
  alternative: "Compare wording",
  useAlternative: "Use this wording",
  edit: "Edit",
  save: "Save",
  recordingPlayer: "Recording playback",
  replay: "Play from",
  speakerWarning:
    "Speaker detection was unavailable. You can assign speakers while editing.",
  verificationWarning:
    "The second model was unavailable. The transcript uses the first pass.",
  manualSpeaker: "Add speaker",
};

type Copy = typeof en;

const pt: Copy = {
  title: "Transcrição de gravações",
  description:
    "Transcreva audiências, depoimentos e outras gravações de áudio ou vídeo com separação por locutor.",
  skip: "Ir para o conteúdo",
  interfaceLanguage: "Idioma da interface",
  creator: "Feito Por Purcena",
  guide: "Orientações",
  guideSteps: [
    "Selecione uma gravação de até duas horas.",
    "No primeiro uso, confirme o download dos modelos.",
    "Revise as falas e baixe a transcrição em formato TXT.",
  ],
  privacy: "Privacidade",
  private: "O navegador processa a gravação e a transcrição neste dispositivo.",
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
  ],
  source: "Código-fonte",
  recordingDetails: "Dados da gravação",
  file: "Arquivo de áudio ou vídeo",
  choose: "Escolher arquivo",
  drop: "ou solte o arquivo aqui",
  supported: "MP3, WAV, M4A, MP4, WebM e outros formatos. Até 512 MB.",
  replace: "Trocar arquivo",
  language: "Idioma da fala",
  auto: "Detectar automaticamente",
  english: "Inglês",
  portuguese: "Português (Brasil)",
  verify: "Conferir com um segundo modelo",
  verifyHint: "Destaca diferenças de texto para você revisar.",
  speakers: "Número de locutores",
  detect: "Detectar automaticamente",
  options: "Opções",
  transcribe: "Transcrever",
  cancel: "Cancelar",
  busy: "Processando sua gravação",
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
  errorDecode:
    "Não foi possível ler a gravação. Tente um arquivo MP3, M4A, WAV, MP4 ou WebM.",
  errorDuration: "Escolha uma gravação de até duas horas.",
  errorTranscription:
    "A transcrição parou. Verifique a conexão para baixar os modelos ou tente uma gravação mais curta.",
  errorRead:
    "O navegador não conseguiu iniciar a transcrição. Tente reabrir a página.",
  noSpeech: "Nenhuma fala foi detectada nesta gravação.",
  transcript: "Transcrição",
  transcriptView: "Visualização da transcrição",
  fullText: "Texto integral",
  reviewTurns: "Revisar por fala",
  suggestedSpeakers: "Confira os nomes e cargos sugeridos na gravação.",
  copy: "Copiar",
  copied: "Copiado",
  copyError: "Não foi possível copiar. Baixe a transcrição para salvá-la.",
  download: "Baixar texto",
  speaker: "Locutor",
  judge: "Juízo",
  rename: "Editar nomes dos locutores",
  unassigned: "Sem locutor",
  overlap: "Falas sobrepostas",
  alternative: "Comparar versões",
  useAlternative: "Usar esta versão",
  edit: "Editar",
  save: "Salvar",
  recordingPlayer: "Reprodução da gravação",
  replay: "Reproduzir a partir de",
  speakerWarning:
    "A detecção de locutores falhou. Você pode atribuir locutores ao editar.",
  verificationWarning:
    "O segundo modelo não ficou disponível. A transcrição usa a primeira versão.",
  manualSpeaker: "Adicionar locutor",
};

export const translations = { en, pt };
export type { Copy };
