function renderMafiaResults(state, language, escape) {
  const arabic = language === "ar";
  const labels = arabic
    ? { mafia: "المافيا", town: "المواطنون", citizen: "مواطن", doctor: "الطبيب", investigator: "المحقق",
        mafiaWin: "فازت المافيا!", townWin: "فاز المواطنون!", alive: "على قيد اللعب", eliminated: "تم إقصاؤه" }
    : { mafia: "Mafia", town: "Citizens", citizen: "Citizen", doctor: "Doctor", investigator: "Detective",
        mafiaWin: "The Mafia wins!", townWin: "The Citizens win!", alive: "Survived", eliminated: "Eliminated" };
  const winner = state.winner === "mafia" ? "mafia" : "town";
  const teams = [winner, winner === "mafia" ? "town" : "mafia"];
  const portrait = winner === "mafia" ? "mafia" : "citizen-male-01";
  const roster = teams.map(team => {
    const players = state.players.filter(player => {
      const role = state.revealedRoles?.[player.id];
      return role && (role === "mafia") === (team === "mafia");
    });
    return '<section class="mafia-results-team"><h3>' + labels[team] + '</h3><ul>' +
      players.map(player => {
        const role = state.revealedRoles[player.id];
        return '<li><strong dir="auto">' + escape(player.name) + '</strong><span>' +
          labels[role] + ' · ' + (player.alive ? labels.alive : labels.eliminated) + '</span></li>';
      }).join("") + '</ul></section>';
  }).join("");
  return '<div class="mafia-results ' + winner + '"><header><img src="/mafia-role-data/' + portrait +
    '.webp" alt=""><h2>' + labels[winner + "Win"] + '</h2></header>' + roster + '</div>';
}
