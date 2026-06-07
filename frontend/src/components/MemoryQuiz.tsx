// Memory Quiz mini-game — playful "do you remember?" multiple choice
import { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { colors, fonts } from "@/src/theme";

const QUESTIONS = [
  {
    q: "Birlikte ilk gittiğimiz kafede ne içmiştik?",
    options: ["Cappuccino", "Türk kahvesi", "Hatırlamıyorum ama önemli değildi"],
    correct: 2,
  },
  {
    q: "Sana ilk kez 'seni seviyorum' dediğimde ne yapıyorduk?",
    options: ["Yürüyorduk", "Film izliyorduk", "Konuşmuyorduk bile, sadece bakışıyorduk"],
    correct: 2,
  },
  {
    q: "Doğru cevap nedir?",
    options: ["Sevdiğim", "Çok sevdiğim", "Tarif edilemez biçimde sevdiğim"],
    correct: 2,
  },
];

export default function MemoryQuiz() {
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  if (step >= QUESTIONS.length) {
    return (
      <View style={styles.box} testID="memory-quiz-done">
        <Text style={styles.label}>Mini Oyun — Hafıza</Text>
        <Text style={styles.body}>Skorun: {score} / {QUESTIONS.length}</Text>
        <Text style={styles.bodyDim}>Aslında her cevap doğruydu. Her şeyi hatırladım ben de.</Text>
      </View>
    );
  }

  const q = QUESTIONS[step];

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
      <Text style={styles.label}>Mini Oyun — Hafıza ({step + 1}/{QUESTIONS.length})</Text>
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
