// Memory Quiz mini-game — bilingual (questions come from i18n)
import { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { colors, fonts } from "@/src/theme";
import { useLang } from "@/src/i18n";

export default function MemoryQuiz() {
  const { t } = useLang();
  const questions = [
    { q: t.q1, options: t.q1a, correct: 2 },
    { q: t.q2, options: t.q2a, correct: 2 },
    { q: t.q3, options: t.q3a, correct: 2 },
  ];

  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  if (step >= questions.length) {
    return (
      <View style={styles.box} testID="memory-quiz-done">
        <Text style={styles.label}>{t.memoryQuizTitle}</Text>
        <Text style={styles.body}>{t.memoryQuizDone}: {score} / {questions.length}</Text>
        <Text style={styles.bodyDim}>{t.memoryQuizEnd}</Text>
      </View>
    );
  }

  const q = questions[step];

  const pick = (i: number) => {
    if (chosen !== null) return;
    setChosen(i);
    if (i === q.correct) setScore((s) => s + 1);
    setTimeout(() => {
      setChosen(null);
      setStep((s) => s + 1);
    }, 900);
  };

  return (
    <View style={styles.box} testID="memory-quiz">
      <Text style={styles.label}>{t.memoryQuizTitle} ({step + 1}/{questions.length})</Text>
      <Text style={styles.body}>{q.q}</Text>
      <View style={styles.options}>
        {q.options.map((opt, i) => {
          const isChosen = chosen === i;
          const isCorrect = chosen !== null && i === q.correct;
          return (
            <Pressable
              key={i}
              testID={`memory-quiz-option-${i}`}
              onPress={() => pick(i)}
              style={[
                styles.opt,
                isChosen && styles.optChosen,
                isCorrect && styles.optCorrect,
              ]}
            >
              <Text style={styles.optText}>{opt}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 36,
    padding: 22,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 14,
  },
  label: { color: colors.gold, fontSize: 11, letterSpacing: 3, textTransform: "uppercase" },
  body: { color: colors.text, fontFamily: fonts.serif, fontSize: 17, lineHeight: 24 },
  bodyDim: { color: colors.textDim, fontFamily: fonts.serif, fontSize: 15, fontStyle: "italic", marginTop: 4 },
  options: { gap: 10, marginTop: 4 },
  opt: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#0d0d0d",
  },
  optChosen: { borderColor: colors.goldDim },
  optCorrect: { borderColor: colors.gold, backgroundColor: colors.goldGlow },
  optText: { color: colors.text, fontSize: 15, lineHeight: 22 },
});
