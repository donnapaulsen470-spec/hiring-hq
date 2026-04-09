import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const role = await prisma.role.create({
    data: {
      title: "Creative Strategist",
      platform: "meta",
      level: "junior",
      location: "Your City",
      salaryMin: 60,
      salaryMax: 100,
      headcount: 2,
      description:
        "Own the creative engine for 4-6 D2C brands. Study the brand, the customer, the category, and the ad account — then turn that into briefs our editors and designers can execute without a hundred follow-ups. This is a performance role. Your creatives will be judged by CTR, hook rate, hold rate, CVR, and ROAS.",
      requirements:
        "2-4 years doing performance creative for D2C brands, Meta-first. You've written briefs that have actually run. You understand unit economics and can read an ad account to tell us what creative is missing.",

      pageIntro:
        `You'll own the creative engine for 4-6 D2C brands. That means studying the brand, the customer, the category, and the ad account. Then turning that into briefs our editors and designers can execute without a hundred follow-ups.

This is not a "make it pretty" role. This is a performance role. Your creatives will be judged by CTR, hook rate, hold rate, CVR, and ROAS. Not by how cool the reel looks.

You'll work directly with Brand Leads, media buyers, editors, and founders. You'll sit between strategy and execution and make sure nothing gets lost in translation.`,

      kraText:
        `1. Brief quality and volume (25%)

- Minimum 40 briefs/month across assigned brands
- Less than 10% brief rejection or major rework rate from editors or Brand Leads
- Every brief must include: hook, angle, script, reference, target metric

2. Creative performance (30%)

- 30%+ of ads shipped from your briefs cross the account's hook rate benchmark
- At least 2 net-new winning angles discovered per brand per month
- Bottom-of-funnel ad winners tracked and documented for reuse

3. Ad account ownership (20%)

- Weekly creative audit for each assigned brand
- Gap analysis delivered every Monday: what's missing in the testing matrix
- Proactive flagging of creative fatigue before media buyers raise it

4. Collaboration and communication (15%)

- EOD updates on Slack, daily, without being asked
- Clean handoffs to editors. Feedback turnaround within 24 hours
- Shows up prepared for Brand Lead syncs with POVs, not questions

5. Learning and contribution (10%)

- Maintains a living swipe file of winning ads across categories
- Shares one creative insight per week in the team channel
- Contributes to Hiring HQ' creative playbook and SOPs`,

      requirementsText:
        `- 2-4 years doing performance creative for D2C brands. Meta-first.
- You've written briefs that have actually run. You can show us what worked and what flopped, and you know why.
- You watch ads for fun. You have opinions on hooks, pacing, and why most DTC ads look the same.
- You understand unit economics. You know why a 2.5 ROAS brand needs different creative than a 4.0 ROAS brand.
- You can read an ad account and tell us what creative is missing. Not just what's running.
- Bonus: you've shot or edited content yourself. Even roughly.`,

      whyJoinText:
        `- Direct exposure to 4-6 D2C brands across categories
- Access to founders, media buyers, and the creative pipeline end-to-end
- AI tools including Claude Team, GoMarble MCP, and internal agents for research and analysis
- Real ownership. Your work will directly move ROAS. We'll tell you exactly how.`,

      growthPathText:
        `Day 30: Brand immersion complete. Creative audit done for all assigned accounts. First 15 briefs shipped.

Day 60: At least 1 net-new winning angle per brand. First performance report delivered.

Day 90: Full creative calendar ownership. Running your own creative review with Brand Leads.`,

      compensationText:
        `Salary range of 6-10 LPA based on experience and portfolio strength. Performance bonuses tied to creative wins and ROAS impact across your assigned brands.`,

      workModeText:
        `Full-time, on-site in Your City. You'll work directly with Brand Leads, media buyers, editors, and founders daily.`,

      interviewLink: "https://app.veloxhire.ai/public/assessment/ec388aab-6b72-4cbf-bb43-f90265a233ee/DirectLink",
    },
  });

  console.log(`Created role: ${role.title} (${role.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
