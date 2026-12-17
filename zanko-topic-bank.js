export function identificationBank(type, rows) {
  const car = type === "car";
  return rows.trim().split("\n").flatMap(row => {
    const [answer, answerAr, easyClue, easyClueAr, secondClue, secondClueAr, question, questionAr, fact, factAr] = row.split("|");
    return [
      ["easy", "Identify the " + (car ? "car" : "brand") + " from this clue: " + easyClue + ".", "حدّد " + (car ? "السيارة" : "العلامة التجارية") + " من هذه القرينة: " + easyClueAr + ".", answer, answerAr],
      ["medium", "Which " + (car ? "model" : "brand") + " is associated with " + secondClue + "?", "ما " + (car ? "الطراز" : "العلامة التجارية") + " المرتبط بهذه القرينة: " + secondClueAr + "؟", answer, answerAr],
      ["hard", question, questionAr, fact, factAr]
    ];
  });
}
