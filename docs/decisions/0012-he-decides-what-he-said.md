# 12. He decides what he said

**Status:** accepted, January 2027

## Context

The examiner received the recording, wrote what it heard and corrected it, all in one question. When it heard "fell" instead of "felt", he received a correction of a mistake that he had not made, and he could do nothing about it. The recording did not help either: the filters of a phone are made for calls, and they cut the soft letters at the end of a word, which are the -s and the -ed.

## Decision

- **Listening and judging are two jobs.** An agent called listener only writes what he says, with his mistakes, and marks the words that it is not sure of. The examiner receives that text and is not allowed to write another one.
- **He reads it before anybody corrects it.** He can repair a word that the microphone lost. The app asks him to leave his mistakes as they were.
- **A doubt is not a mistake.** The code throws away every correction that touches a word that was not clear.
- **A better recording.** No filters by default, the level raised by the app, the silences cut, and sent as WAV of one channel, which is one of the formats that Gemini documents. If he cannot be heard, the screen says it while he talks.
- **His own phone decides.** "Test my microphone" records the same sentence with and without filters, counts the words that were understood and keeps the better way.
- **In the exam there is no transcript.** As in the real one, he talks and goes on.

## Consequences

- One more question to Gemini for each spoken answer, with a limit of 60 each day. If nobody can listen, the examiner works as before.
- WAV is bigger than the compressed recording: about 2 MB for each minute. For a talk of more than four minutes, the compressed one is sent.
- The listener chooses the word that makes sense when two sound the same in his accent. So it can hide a mistake of pronunciation, and the examiner still has the audio to judge the sounds.
