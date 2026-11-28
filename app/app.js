
const API = "/api";

const $ = (id) => document.getElementById(id);

let recognition = null;
let isListening = false;
let latestAnswer = "";

const languageSettings = {
  English: {
    speech: "en-IN",
    voice: "en-IN"
  },
  Hindi: {
    speech: "hi-IN",
    voice: "hi-IN"
  },
  Telugu: {
    speech: "te-IN",
    voice: "te-IN"
  }
};

function selectedLanguage() {
  return $("language").value;
}

function setStatus(message) {
  $("status").textContent = message;
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function resetConversation() {
  stopSpeaking();

  $("transcriptBox").classList.add("hidden");
  $("confirmArea").classList.add("hidden");
  $("answerBox").classList.add("hidden");
  $("emptyConversation").classList.remove("hidden");

  $("heardText").textContent = "";
  $("editedMessage").value = "";
  $("answerText").textContent = "";

  latestAnswer = "";
}

function showRecognizedText(text) {
  $("emptyConversation").classList.add("hidden");
  $("transcriptBox").classList.remove("hidden");
  $("confirmArea").classList.remove("hidden");
  $("answerBox").classList.add("hidden");

  $("heardText").textContent = text;
  $("editedMessage").value = text;

  setStatus("Please check your message before sending it.");
}

function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    setStatus(
      "Voice recognition is not supported in this browser. Please use the typing option."
    );
    return;
  }

  if (isListening && recognition) {
    recognition.stop();
    return;
  }

  stopSpeaking();

  recognition = new SpeechRecognition();

  const language = selectedLanguage();
  recognition.lang = languageSettings[language].speech;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = "";

  recognition.onstart = () => {
    isListening = true;

    $("micButton").classList.add("listening");
    $("micLabel").textContent = "Listening... tap to stop";

    setStatus("I'm listening. Please speak naturally.");
  };

  recognition.onresult = (event) => {
    let interimTranscript = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalTranscript += transcript;
      } else {
        interimTranscript += transcript;
      }
    }

    $("voiceHint").textContent =
      finalTranscript + interimTranscript;
  };

  recognition.onerror = (event) => {
    if (event.error === "not-allowed") {
      setStatus(
        "Microphone permission denied. Allow microphone access in Chrome settings."
      );
    } else if (event.error === "no-speech") {
      setStatus("No speech detected. Please try speaking again.");
    } else if (event.error === "network") {
      setStatus("Speech recognition network issue. Please try again.");
    } else {
      setStatus("Voice input issue: " + event.error);
    }
  };

  recognition.onend = () => {
    isListening = false;

    $("micButton").classList.remove("listening");
    $("micLabel").textContent = "Tap to speak";

    recognition = null;

    if (finalTranscript.trim()) {
      showRecognizedText(finalTranscript.trim());
    } else if ($("confirmArea").classList.contains("hidden")) {
      $("voiceHint").textContent =
        "Press the microphone and ask me anything.";
    }
  };

  try {
    recognition.start();
  } catch (error) {
    isListening = false;
    recognition = null;
    setStatus("Could not start the microphone. Please try again.");
  }
}

async function sendMessage() {
  const message = $("editedMessage").value.trim();

  if (!message) {
    setStatus("Please speak or type a question first.");
    return;
  }

  stopSpeaking();

  $("sendButton").disabled = true;
  $("sendButton").textContent = "Thinking...";

  $("answerBox").classList.add("hidden");
  setStatus("AwaazSaathi is thinking. Please wait...");

  try {
    const response = await fetch(`${API}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: message,
        language: selectedLanguage()
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "The assistant could not process your question."
      );
    }

    if (!data.answer) {
      throw new Error("The assistant returned an empty response.");
    }

    latestAnswer = data.answer;

    $("answerText").textContent = latestAnswer;
    $("answerBox").classList.remove("hidden");
    $("emptyConversation").classList.add("hidden");

    $("heardText").textContent = message;
    $("transcriptBox").classList.remove("hidden");
    $("confirmArea").classList.add("hidden");

    setStatus("Your answer is ready!");

  } catch (error) {
    setStatus(error.message);
  } finally {
    $("sendButton").disabled = false;
    $("sendButton").textContent = "Confirm and ask";
  }
}

function speakAnswer() {
  if (!latestAnswer) {
    setStatus("There is no answer to read yet.");
    return;
  }

  if (!("speechSynthesis" in window)) {
    setStatus("Speech playback is not supported in this browser.");
    return;
  }

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(latestAnswer);
  const language = selectedLanguage();

  utterance.lang = languageSettings[language].voice;
  utterance.rate = 0.9;
  utterance.pitch = 1;

  utterance.onstart = () => {
    setStatus("Speaking your answer...");
  };

  utterance.onend = () => {
    setStatus("Ready for your next question.");
  };

  utterance.onerror = () => {
    setStatus("Could not play the answer aloud on this device.");
  };

  window.speechSynthesis.speak(utterance);
}

function sendTypedMessage() {
  const message = $("typedMessage").value.trim();

  if (!message) {
    setStatus("Please type a question first.");
    return;
  }

  $("emptyConversation").classList.add("hidden");
  $("transcriptBox").classList.remove("hidden");
  $("heardText").textContent = message;
  $("editedMessage").value = message;
  $("confirmArea").classList.add("hidden");

  $("typedMessage").value = "";

  sendMessageFromTyped(message);
}

async function sendMessageFromTyped(message) {
  $("sendButton").disabled = true;
  $("answerBox").classList.add("hidden");

  setStatus("AwaazSaathi is thinking...");

  try {
    const response = await fetch(`${API}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message,
        language: selectedLanguage()
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to get an answer.");
    }

    latestAnswer = data.answer;

    $("answerText").textContent = latestAnswer;
    $("answerBox").classList.remove("hidden");

    setStatus("Your answer is ready!");

  } catch (error) {
    setStatus(error.message);
  } finally {
    $("sendButton").disabled = false;
  }
}

// Microphone
$("micButton").addEventListener("click", startVoice);

// Confirm recognized message
$("sendButton").addEventListener("click", sendMessage);

// Repeat voice input
$("repeatButton").addEventListener("click", () => {
  $("confirmArea").classList.add("hidden");
  $("transcriptBox").classList.add("hidden");
  $("voiceHint").textContent = "Press the microphone and speak again.";
  startVoice();
});

// Read answer aloud
$("speakButton").addEventListener("click", speakAnswer);

// Typed question
$("typedSendButton").addEventListener("click", sendTypedMessage);

$("typedMessage").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    sendTypedMessage();
  }
});

// Category suggestions
document.querySelectorAll(".category-card").forEach((card) => {
  card.addEventListener("click", () => {
    const prompt = card.dataset.prompt;

    $("typedMessage").value = prompt;
    sendTypedMessage();
  });
});

// Clear conversation
$("clearButton").addEventListener("click", () => {
  resetConversation();
  $("voiceHint").textContent =
    "Press the microphone and ask me anything.";
  setStatus("Your conversation has been cleared.");
});

// Language change
$("language").addEventListener("change", () => {
  stopSpeaking();

  setStatus(
    "Language changed to " + selectedLanguage() + ". You can start speaking."
  );
});

// Initial status
setStatus("Namaste! I'm ready to listen.");
