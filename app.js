function buildHistoricalBuckets(period) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const currentMonday = getMondayOfDate(today);
  const currentWeekKey = toLocalIsoDate(currentMonday);
  const currentTotalMonths = today.getFullYear() * 12 + today.getMonth();
  const currentQIndex = today.getFullYear() * 4 + Math.floor(today.getMonth() / 3);
  const currentYear = today.getFullYear();

  const buckets = [];

  if (period === "weekly") {
    const selectedMonday = selectedWeekStart
      ? (() => {
          const [y, m, d] = selectedWeekStart.split("-").map(Number);
          return new Date(y, m - 1, d);
        })()
      : currentMonday;

    const totalWindow = 9; // 9 real weeks total, never past currentMonday
    const idealEnd = new Date(selectedMonday);
    idealEnd.setDate(selectedMonday.getDate() + 4 * 7);
    const endMonday = idealEnd > currentMonday ? new Date(currentMonday) : idealEnd;
    const startMonday = new Date(endMonday);
    startMonday.setDate(endMonday.getDate() - (totalWindow - 1) * 7);

    for (let i = 0; i < totalWindow; i++) {
      const start = new Date(startMonday);
      start.setDate(startMonday.getDate() + i * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const startStr = toLocalIsoDate(start);
      const endStr = toLocalIsoDate(end);
      const matching = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const shortLabel = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      buckets.push({
        label: shortLabel,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: startStr === toLocalIsoDate(selectedMonday),
        isCurrent: startStr === currentWeekKey
      });
    }

    const selectedWeekLabel = selectedMonday.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return {
      title: `Weekly Discipleship Trend — Selected: Week of ${selectedWeekLabel}`,
      subtitle: "Comparing adjacent recorded weeks (up to current week)",
      buckets
    };
  }

  if (period === "all") {
    const dated = allSessions.filter(s => Boolean(s.date));
    const earliestYm = dated.map(s => s.date.slice(0, 7)).sort()[0] || currentMonthKey;
    const [eY, eM] = earliestYm.split("-").map(Number);
    const startTotalMonths = (eY || today.getFullYear()) * 12 + ((eM || (today.getMonth() + 1)) - 1);

    for (let mTotal = startTotalMonths; mTotal <= currentTotalMonths; mTotal++) {
      const year = Math.floor(mTotal / 12);
      const monthIdx = ((mTotal % 12) + 12) % 12;
      const ym = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
      const matching = dated.filter(s => s.date.startsWith(ym));
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const monthName = new Date(year, monthIdx, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      buckets.push({
        label: monthName,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: false,
        isCurrent: ym === currentMonthKey
      });
    }

    return {
      title: "Full Monthly Discipleship History (All Recorded Months)",
      subtitle: `Spanning from ${earliestYm} through ${currentMonthKey}`,
      buckets
    };
  }

  if (period === "monthly") {
    const [selYStr, selMStr] = (selectedMonthValue || currentMonthKey).split("-");
    const selYear = Number(selYStr) || today.getFullYear();
    const selMonthIdx = (Number(selMStr) || (today.getMonth() + 1)) - 1;
    const selTotalMonths = Math.min(selYear * 12 + selMonthIdx, currentTotalMonths);
    const selMonthKey = `${Math.floor(selTotalMonths / 12)}-${String((((selTotalMonths % 12) + 12) % 12) + 1).padStart(2, "0")}`;

    // Center around selected month (4 behind, up to 4 forward), capped at currentTotalMonths so no future empty months appear
    const windowSize = 9;
    const endTotalMonths = Math.min(currentTotalMonths, selTotalMonths + 4);
    const startTotalMonths = endTotalMonths - (windowSize - 1);

    for (let mTotal = startTotalMonths; mTotal <= endTotalMonths; mTotal++) {
      const year = Math.floor(mTotal / 12);
      const monthIdx = ((mTotal % 12) + 12) % 12;
      const ym = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
      const matching = allSessions.filter(s => (s.date || "").startsWith(ym));
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const monthName = new Date(year, monthIdx, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      buckets.push({
        label: monthName,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: ym === selMonthKey,
        isCurrent: ym === currentMonthKey
      });
    }

    const selectedMonthLabel = new Date(selYear, selMonthIdx, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return {
      title: `Monthly Discipleship Trend — Selected: ${selectedMonthLabel}`,
      subtitle: `Comparing adjacent months around ${selectedMonthLabel} (up to current month)`,
      buckets
    };
  }

  if (period === "quarterly") {
    const [yPart, qPart] = (selectedQuarterKey || `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`).split("-Q");
    const selYear = Number(yPart) || today.getFullYear();
    const selQ = Math.max(0, Math.min(3, (Number(qPart) || 1) - 1));
    const selTotalQ = Math.min(selYear * 4 + selQ, currentQIndex);
    const selKey = `${Math.floor(selTotalQ / 4)}-Q${(((selTotalQ % 4) + 4) % 4) + 1}`;
    const curKey = `${today.getFullYear()}-Q${Math.floor(today.getMonth() / 3) + 1}`;

    const windowSize = 6;
    const endTotalQ = Math.min(currentQIndex, selTotalQ + 2);
    const startTotalQ = endTotalQ - (windowSize - 1);

    for (let totalQ = startTotalQ; totalQ <= endTotalQ; totalQ++) {
      const year = Math.floor(totalQ / 4);
      const qIdx = ((totalQ % 4) + 4) % 4;
      const startMonth = qIdx * 3;
      const startStr = toLocalIsoDate(new Date(year, startMonth, 1));
      const endStr = toLocalIsoDate(new Date(year, startMonth + 3, 0));
      const matching = allSessions.filter(s => s.date && s.date >= startStr && s.date <= endStr);
      const breakdown = summarizeMeetingFormats(matching);
      const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
      const key = `${year}-Q${qIdx + 1}`;
      buckets.push({
        label: `Q${qIdx + 1} ${year}`,
        count: matching.length,
        filteredCount,
        breakdown,
        isSelected: key === selKey,
        isCurrent: key === curKey
      });
    }

    return {
      title: `Quarterly Discipleship Trend — Selected: ${formatQuarterFullLabel(selQ + 1, selYear)}`,
      subtitle: "Comparing adjacent quarters (up to current quarter)",
      buckets
    };
  }

  const selYear = Math.min(Number(selectedYearValue) || currentYear, currentYear);
  const windowSize = 5;
  const endYear = Math.min(currentYear, selYear + 2);
  const startYear = endYear - (windowSize - 1);

  for (let year = startYear; year <= endYear; year++) {
    const matching = allSessions.filter(s => (s.date || "").startsWith(`${year}-`));
    const breakdown = summarizeMeetingFormats(matching);
    const filteredCount = filterMeetingsByType(matching, trendTypeFilter).length;
    buckets.push({
      label: String(year),
      count: matching.length,
      filteredCount,
      breakdown,
      isSelected: year === selYear,
      isCurrent: year === currentYear
    });
  }

  return {
    title: `Yearly Discipleship Trend — Selected: Year ${selYear}`,
    subtitle: "Comparing adjacent years (up to current year)",
    buckets
  };
}
