// Base quote before optional services. Each meeting lasts one hour.
function retainerBase({ months, meetings = 2, calls = 1 }) {
  const hoursPerMonth = meetings * 4;
  const meetingCostPerMonth = hoursPerMonth * 100;
  const onboardingCost = calls * 150;
  return {
    hoursPerMonth, meetingCostPerMonth, onboardingCost,
    total: meetingCostPerMonth * months + onboardingCost,
  };
}
