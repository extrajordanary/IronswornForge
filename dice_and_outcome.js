// Dice and outcome resolution: no persistence, no dependency on any other
// class. Pure dice rolling plus Ironsworn move-resolution math.

class DiceAndOutcomeManager {
  rollDie(max = 6) {
    return Math.floor(Math.random() * max) + 1;
  }

  rollActionDie() {
    return this.rollDie(6);
  }

  rollChallengeDice() {
    return [this.rollDie(10), this.rollDie(10)];
  }

  // Accepts pre-rolled actionDie/challengeDice (e.g. for manual entry or
  // testing) and rolls whichever ones are omitted. stat/bonus are added to
  // the action die to get the action score compared against each challenge die.
  resolveMove({ stat = 0, bonus = 0, actionDie = null, challengeDice = null } = {}) {
    const die = actionDie ?? this.rollActionDie();
    const challenge = challengeDice ?? this.rollChallengeDice();
    const actionTotal = die + stat + bonus;

    const results = challenge.map(c => {
      if (actionTotal > c) return 'win';
      if (actionTotal === c) return 'tie';
      return 'lose';
    });

    const wins = results.filter(r => r === 'win').length;
    const match = challenge[0] === challenge[1];
    const outcome = wins === 2 ? 'strong hit' : wins === 1 ? 'weak hit' : 'miss';

    return {
      actionDie: die,
      stat,
      bonus,
      actionTotal,
      challengeDice: challenge,
      results,
      match,
      outcome
    };
  }
}
