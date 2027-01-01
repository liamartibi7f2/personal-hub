/* ============================================================
   HUB.OS — modules/cashflow.js
   CashFlow (Wallet.OS) — Personal Finance Tracker
   Data model mirrors "CashDuck Tracking.xlsx":
     - Monthly Summary with net worth, income & expense breakdowns
     - Income categories: Lương, Kinh doanh/đầu tư, Lãi & đầu tư, Thu nhập bị động, Trợ cấp, Thu nhập khác
     - Expense categories: Nhà ở, Ăn uống, Di chuyển, Tiêu dùng thiết yếu,
       Tiêu dùng khác, Giải trí (id: doodad), Cho đi, Phát triển bản thân, Sức khỏe, Chi phí khác
     - Balance snapshots (Tiền mặt + Thẻ ngân hàng + Tiết kiệm + Đầu tư + Cho mượn - Nợ)
     - Export to .xlsx for end-of-month reporting
   ============================================================ */

const cashflowModule = (function () {
  'use strict';

  // ── Constants ──
  const SAVE_DELAY  = 400;

// ── Category definitions (Bilingual: name = EN, nameVI = VI) ──
  const INCOME_CATEGORIES = [
    { id: 'luong',             name: '💰 Salary',                 nameVI: '💰 Lương' },
    { id: 'kinh-doanh',        name: '📈 Business & Investment',  nameVI: '📈 Kinh doanh, đầu tư' },
    { id: 'lai-dau-tu',        name: '📈 Interest & Dividends',   nameVI: '📈 Lãi & đầu tư' },
    { id: 'thu-nhap-bi-dong',  name: '💎 Passive Income',         nameVI: '💎 Thu nhập bị động' },
    { id: 'tro-cap',           name: '🎁 Allowance & Gifts',      nameVI: '🎁 Trợ cấp' },
    { id: 'thu-nhap-khac',     name: '💵 Other Income',           nameVI: '💵 Thu nhập khác' },
    { id: 'tiet-kiem',         name: '🐷 Withdraw from Savings',  nameVI: '🐷 Rút từ tiết kiệm' }
  ];

  const EXPENSE_CATEGORIES = [
    { id: 'nha-o',                 name: '🏠 Housing',              nameVI: '🏠 Nhà ở' },
    { id: 'an-uong',               name: '🍜 Food & Dining',        nameVI: '🍜 Ăn uống' },
    { id: 'di-chuyen',             name: '🛵 Transportation',       nameVI: '🛵 Di chuyển' },
    { id: 'tieu-dung-thiet-yeu',   name: '🛒 Essentials',           nameVI: '🛒 Tiêu dùng thiết yếu' },
    { id: 'tieu-dung-khac',        name: '🛍️ Other Shopping',       nameVI: '🛍️ Tiêu dùng khác' },
    { id: 'doodad',                name: '🎮 Entertainment',        nameVI: '🎮 Giải trí' },
    { id: 'cho-di',                name: '❤️ Giving & Charity',     nameVI: '❤️ Cho đi' },
    { id: 'phat-trien-ban-than',   name: '📚 Self-Development',     nameVI: '📚 Phát triển bản thân' },
    { id: 'suc-khoe',              name: '🩺 Healthcare',           nameVI: '🩺 Sức khỏe' },
    { id: 'chi-phi-khac',          name: '🏷️ Other Expenses',       nameVI: '🏷️ Chi phí khác' },
    { id: 'tiet-kiem',             name: '🐷 Transfer to Savings',  nameVI: '🐷 Chuyển vào tiết kiệm' }
  ];

  // ── Balance account types ──
  const BALANCE_ACCOUNTS = [
    { id: 'tien-mat',       name: 'Cash',          nameVI: 'Tiền mặt' },
    { id: 'the-ngan-hang',  name: 'Bank Card',     nameVI: 'Thẻ ngân hàng' },
    { id: 'tiet-kiem',      name: 'Savings',       nameVI: 'Tiết kiệm' },
    { id: 'dau-tu',         name: 'Investments',   nameVI: 'Đầu tư' },
    { id: 'cho-muon',       name: 'Loans Given',   nameVI: 'Cho mượn' },
    { id: 'no',             name: 'Debts',         nameVI: 'Nợ' }
  ];

  // ── Source types (3-way categorization) ──
  const SOURCE_TYPES = [
    { id: 'uncategorized', name: 'Uncategorized', nameVI: 'Chưa phân loại' },
    { id: 'bank',          name: 'Bank Transfer', nameVI: 'Chuyển khoản' },
    { id: 'cash',          name: 'Cash',          nameVI: 'Tiền mặt' }
  ];

  // ── Category emoji mapping for backward compatibility ──
  const CATEGORY_ICONS = {
    'Nhà ở':                    '🏠 Nhà ở',
    'Ăn uống':                  '🍜 Ăn uống',
    'Di chuyển':                '🛵 Di chuyển',
    'Tiêu dùng thiết yếu':      '🛒 Tiêu dùng thiết yếu',
    'Tiêu dùng khác':           '🛍️ Tiêu dùng khác',
    'Doodad':                   '🎮 Doodad',
    'Cho đi':                   '❤️ Cho đi',
    'Phát triển bản thân':      '📚 Phát triển bản thân',
    'Chi phí khác':             '🏷️ Chi phí khác',
    'Tiết kiệm':                '🐷 Tiết kiệm',
    'Lương':                    '💰 Lương',
    'Kinh doanh, đầu tư':       '📈 Kinh doanh, đầu tư',
    'Thu nhập bị động':         '💎 Thu nhập bị động',
    'Trợ cấp':                  '🎁 Trợ cấp',
    'Lãi & đầu tư':             '📈 Lãi & đầu tư',
    'Thu nhập khác':            '💵 Thu nhập khác'
  };

  // ============================================================
  //   I18N DICTIONARY — All static & dynamic UI strings
  // ============================================================

  var CASHFLOW_I18N = {
    en: {
      // Summary cards
      netWorthLabel:       'NET WORTH',
      netWorthSub:         'ALL-TIME NET WORTH',
      savingsLabel:        'SAVINGS / INVESTMENTS',
      savingsSub:          'SAVINGS & INVESTMENTS',
      incomeLabel:         'INCOME',
      incomeSub:           'TOTAL INCOME',
      expenseLabel:        'EXPENSE',
      expenseSub:          'TOTAL EXPENSE',
      cashWalletLabel:     'CASH WALLET',
      cashWalletSub:       'PHYSICAL CASH ON HAND',
      bankAccountLabel:    'BANK ACCOUNT',
      bankAccountSub:      'DIGITAL / BANK BALANCE',
      uncategorizedLabel:  'UNCATEGORIZED',
      uncategorizedSub:    'NEEDS REVIEW',

      // Dashboard v2
      cfdTitle:            'Financial overview',
      cfdHide:             'Hide balances',
      cfdShow:             'Show balances',
      cfdNetWorth:         'Net worth',
      cfdBank:             'Bank',
      cfdCash:             'Cash',
      cfdSavings:          'Savings & investments',
      cfdCashflow:         'Cash flow',
      cfdRemaining:        'Remaining',
      cfdIncome:           'Income',
      cfdExpense:          'Expenses',
      cfdSaved:            'Saved',
      cfdUncategorized:    'Uncategorized',
      cfdNeedsReview:      'needs review',
      cfdDebt:             'Pending debts',
      cfdPeriodDay:        'Last 30 days',
      cfdMonth:            'Month',
      cfdYear:             'Year',
      cfdTrendMore:        'Details',
      cfdTrendLess:        'Collapse',
      cfdLast6:            'Last 6 months',
      cfdTargetLbl:        'Target {t}%',
      cfdSaveRate6:        'Savings rate, last 6 months',
      cfdPts:              'pts',
      cfdVsMonth:          'vs',
      cfdMonthShort:       'M',
      cfdVsAvg3:           'vs 3-month average',
      cfdMeetsTarget:      'Target {t}% reached',
      cfdBelowTarget:      '{x} pts to reach {t}% target',
      cfdBest6:            'Best of 6 months',
      cfdWorst6:           'Lowest of 6 months',
      cfdNoData:           'Not enough data to compare yet',
      cfdPartial:          'Estimate up to day {d}, compared over the same days',
      cfdWhy:              'What changed vs {m} (same period)',
      cfqLabel: 'Quick add', cfqPlaceholder: 'Type one or many: pho 55k · grab 48k yesterday · salary 20tr',
      cfqHint: 'Enter to save · Shift+Enter new line · Esc to clear · multiple: separate by comma or new line · understands 35k, 1tr2, yesterday, 5/10',
      cfqSave: 'Save', cfqExpense: 'Expense', cfqIncome: 'Income', cfqToggleType: 'Switch income / expense',
      cfqNeedAmount: 'Add an amount, e.g. 55k or 1tr2', cfqUnsure: 'Not sure about the category, please check',
      cfqAssumedK: 'Read as {x}', cfqSaved: 'Added', cfqUndo: 'Undo', cfqUndone: 'Undone',
      cfqDate: 'Date', cfqCategory: 'Category', cfqSource: 'Source', cfqSaveFail: 'Could not save, please check',
      cfqPick: 'Pick a category', cfqMore: 'More', cfqSaveN: 'Save {n}', cfqRowsN: '{n} entries', cfqMissAmt: 'Amount missing',
      cfqAddedN: 'Added {n} entries', cfqLeft: '{n} left to fix', cfqUndoAll: 'Undo all', cfqIncludeRow: 'Include this entry',
      cfqClear: 'Clear',

      // Edit balance prompts & toasts
      editNetWorthTitle:   'Edit Net Worth',
      editBankTitle:       'Edit Bank Balance',
      editCashTitle:       'Edit Cash Balance',
      editSavingsTitle:    'Edit Savings & Investments',
      promptNetWorth:      'Enter target Net Worth (VND):',
      promptSavings:       'Enter target Savings / Investments balance (VND):',
      promptBank:          'Enter target Bank balance (VND):',
      promptCash:          'Enter target Cash balance (VND):',
      toastNetWorth:       '✅ Net Worth: ',
      toastSavings:        '✅ Savings / Investments: ',
      toastBank:           '✅ Bank Balance: ',
      toastCash:           '✅ Cash Balance: ',
      promptBudget:        'Enter maximum monthly budget (VND)\n(Enter 0 to remove budget for this category):',
      // ── Budget Studio ──
      bsKind_fixed: 'Fixed',
      bsKind_flex: 'Flexible',
      bsKind_goal: 'Goal',
      bsKindHint_fixed: 'Paid once a month (rent, tuition…). No daily-pace warnings.',
      bsKindHint_flex: 'Spent steadily through the month (food, shopping…). Warns when you spend faster than the month’s pace.',
      bsKindHint_goal: 'A level you want to reach (giving, self-development…). Exceeding it is not flagged red.',
      bsMonth: 'Month {m}/{y}',
      bsNoteGoalDone: 'Goal reached',
      bsNoteGoalOver: ' · over by {v}',
      bsNoteGoalLeft: '{v} short of the goal',
      bsNoteOver: 'Over budget by {v}',
      bsNoteFixedPaid: 'Fixed cost · paid in full',
      bsNoteFixedLeft: 'Fixed cost · {v} left',
      bsNoteFixedUnpaid: 'Fixed cost · not paid yet',
      bsNoteNoSpend: 'Nothing spent · safe {v}/day',
      bsNoteHit: 'Projected to hit the limit on day {d} · safe {v}/day',
      bsNoteProj: 'Projected month-end ≈ {p} · {l} left ({v}/day)',
      bsNoteFuture: 'Not started',
      bsNoteSurplus: '{v} left over',
      bsSparkAria: 'Category spending over the last 6 months',
      bsStatCur: 'Spent this month',
      bsStatAvg: '3-month avg',
      bsStatPrev: 'Last month',
      bsSparkCap: 'Last 6 months',
      bsSparkLimit: ' · dashed line = limit',
      bsHintType: 'Type 1.4m, 500k or 1,500,000',
      bsHintBad: 'Can’t read that number — try 1.4m, 500k or 1,500,000',
      bsPreviewUsed: ' · {p}% of this limit used',
      bsAddTitle: 'Add budget',
      bsPickCat: 'Pick a category first',
      bsInvalid: 'Enter a valid limit (greater than 0)',
      bsSaved: 'Budget saved for {n}: {v}',
      bsRemoveConfirm: 'Click again to remove',
      bsRemove: 'Remove budget',
      bsRemoved: 'Budget for {n} removed from {m}',
      bsCategory: 'Category',
      bsChoose: '— Choose a category —',
      bsClose: 'Close',
      bsKicker: 'Budget Studio',
      bsLimitLabel: 'Monthly limit',
      bsQAvg: '3-mo avg',
      bsQPrev: 'Same as last month',
      bsKindLabel: 'Category type',
      bsFootNote: 'Applies from {m} and carries over to later months. Earlier months stay unchanged.',
      bsSetFor: 'Set budget for {n}',
      bsOverviewKicker: 'Budget {m}',
      bsDayOf: 'Day {d}/{n} · ',
      bsLeft: '{v} left',
      bsOverBy: 'Over by {v}',
      bsToday: 'Today: day {d}/{n}',
      bsAddBtn: '＋ Add category budget',
      bsXferTip: 'Savings transfers and debt recovery are not real income or expenses',
      bsXferLabel: 'Excluded from income/expense',
      editBudgetTitle:     'Set budget',

      // Chart & Heatmap
      chartTitle:          'INCOME VS EXPENSE',
      chartIncome:         'Income',
      chartExpense:        'Expense',
      chartCash:           'Cash Flow',
      chartBank:           'Bank Flow',
      chartDay:            'Day',
      chartMonth:          'Month',
      chartYear:           'Year',
      viewChart:           'Chart',
      viewHeatmap:         'Heatmap',
      cfcDay:              'Day',
      cfcPeriods:          '{n} periods',
      cfcTotalIn:          'Total income',
      cfcTotalOut:         'Total expense',
      cfcNetFlow:          'Net cash flow',
      cfcLatest:           'Latest period',
      cfcLastExpense:      'Spent in {label}',
      cfcAvgPerPeriod:     'avg {v} / period',
      cfcPeak:             'Peak {label} · {v}',
      cfcSavingsRate:      'Savings rate {v}',
      cfcVsPrev:           'vs previous',
      cfcOngoing:          'in progress',
      cfcNet:              'Net',
      cfcAvgExpense:       'Avg expense',
      cfcCash:             'Cash',
      cfcBank:             'Bank',
      cfcRate:             'Savings rate',
      cfcEmptyTitle:       'No data to chart yet',
      cfcEmptyHint:        'Add a few transactions and your trend will appear here.',
      cfcHint:             'Click a legend item to show or hide it · highlighted column = period you are viewing',
      cfcAria:             'Income versus expense chart, {n} periods',
      heatmapDailyLimit:   'Limit:',
      heatmapPerDay:       '/ day',
      heatmapLevel0:       'Safe',
      heatmapLevel1:       'Under 50%',
      heatmapLevel2:       '50-100%',
      heatmapLevel3:       'Over Limit',
      heatmapTotalSpent:   'Total Spent:',
      heatmapTopCategory:  'Top Category:',
      heatmapNoExpense:    'No expenses',
      heatmapPrevMonth:    'Previous month',
      heatmapNextMonth:    'Next month',
      heatmapThisMonth:    'This month',
      heatmapPickMonth:    'Pick a month',
      heatmapPrevYear:     'Previous year',
      heatmapNextYear:     'Next year',
      heatmapHasData:      'Has expenses',

      // Action bar
      addTx:               'Add Transaction',
      importXlsx:          'Import .xlsx',
      exportXlsx:          'Export to .xlsx',

      // Ledger
      categoryToggle:      '📊 Detailed Stats',
      categoryTitle:       'CATEGORY BREAKDOWN',
      tabLedger:           'Transactions',
      tabStats:            'Statistics',
      cfSubLedger:         'Transactions',
      cfSubAnalytics:      'Analytics',
      cfSubPlanning:       'Goals & Debt',
      cfSubAI:             'AI Advisor',
      cfSubNavLabel:       'CashFlow sections',
      addTxShort:          'Add Detail',
      breakdownIncome:     '⬆ Income',
      breakdownExpense:    '⬇ Expense',

      // Table & Filters
      thDate:              'Date',
      thDesc:              'Description',
      thCat:               'Category',
      thAmt:               'Amount',
      labelDateFrom:       'From',
      labelDateTo:         'To',
      sortNewest:          'Newest First',
      sortOldest:          'Oldest First',
      sortHighest:         'Highest First',
      sortLowest:          'Lowest First',
      sortNone:            'No Sort',
      labelKeyword:        'Keyword',
      labelSelectCategories: 'Select Categories',
      labelMin:            'Min (VND)',
      labelMax:            'Max (VND)',
      placeholderKeyword:  'Search description...',
      btnClear:            'Clear',
      btnApply:            'Apply',
      noFilterMatch:       'No transactions match the current filter.',
      noCategoryData:      'No category data for this month.',
      noTxYet:             'No transactions yet.',
      noTxHint:            'Tap <strong>Add Transaction</strong> to start tracking.',
      txCount_zero:        '0 entries',
      txCount_one:         '1 entry',
      txCount_other:       'entries',
      btnEditTx:           'Edit',
      btnDeleteTx:         'Delete',

      // Modal
      modalTitle:          'New Transaction',
      modalTitleEdit:      'Edit Transaction',
      tabExpense:          'Expense',
      tabIncome:           'Income',
      tabTransfer:         'Transfer',
      labelFrom:           'From',
      labelTo:             'To',
      walletBank:          'Bank',
      walletCash:          'Cash',
      walletSavings:       'Savings',
      walletUncategorized: 'Uncategorized',
      transferSwap:        'Swap direction',
      transferHint:        'Moves money between your own wallets. It is not income or expense.',
      transferSame:        'Pick two different wallets.',
      transferLow:         'Only {n} left in {wallet} — you can still save.',
      cfqTransfer:         'Transfer',
      legDepositWallet:    '🐷 Transfer to savings',
      legDepositPool:      '🐷 Savings deposit (fund side)',
      legWithdrawWallet:   '🐷 Withdraw from savings',
      legWithdrawPool:     '🐷 Savings withdrawal (fund side)',
      migrationDone:       'Merged {n} savings entries into single transfers',
      labelAmount:         'Amount (VND)',
      labelDate:           'Date',
      labelDesc:           'Description',
      labelCategory:       'Category',
      labelSource:         'Source',
      sourceUncategorized: 'Uncategorized',
      sourceCash:          'Cash (Physical)',
      sourceBank:          'Bank Transfer',
      sourceSavings:       'Savings',
      placeholderDesc:     'e.g. Grab, coffee, books...',
      btnCancel:           'Cancel',
      btnSave:             'Save',

      // Import / Export
      importNoRows:        'No valid rows found in the file (all',
      importRowsInvalid:   'rows were invalid).',
      importSuccess:       'Imported',
      importSuccess1:      'transactions (replaced all existing data).',
      importSkipped:       'Skipped',
      importInvalidRows:   'invalid rows.',
      importSkippedSheets: 'Skipped sheets:',
      importFailed:        'Import failed — check console for details.',
      importNotLoaded:     'XLSX library not loaded.',
      exportEmpty:         'No transactions to export.',
      exportFailed:        'Export failed — try again.',

      // AI Financial Advisor & Key Modal
      aiHeaderTitle:          'AI Financial Advisor',
      aiStatusReady:          'Ready',
      aiStatusBusy:           'Analyzing…',
      aiStatusBg:             'Analyzing… (running in background)',
      aiNewChat:              'New conversation',
      aiSettingsTitle:        'API Key Settings',
      aiInsightTag:           'Insight',
      aiInsightAnalyzing:     'Analyzing this month’s spending data…',
      aiTabPlan:              'Spending Plan',
      aiTabChat:              'Ask AI',
      aiChatPlaceholder:      'Ask about your spending, budget, or savings goals…',
      aiBtnSend:              'Send',
      aiBtnStop:              'Stop',
      aiAskBtn:               'Ask AI',
      aiKeyModalTitle:        '🔑 AI API Key Management',
      aiKeyGeminiLabel:       'Gemini API Key',
      aiKeyGeminiPlaceholder: 'Enter Gemini API Key...',
      aiKeyNvidiaLabel:       'Nvidia NIM API Key',
      aiKeyNvidiaPlaceholder: 'Enter Nvidia NIM API Key...',
      aiKeySave:              'Save Keys',
      aiKeyClear:             'Clear Keys',
      aiKeyClose:             'Close'
    },

    vi: {
      // Summary cards
      netWorthLabel:       'TỔNG TÀI SẢN',
      netWorthSub:         'TÀI SẢN HIỆN CÓ',
      savingsLabel:        'TIẾT KIỆM / ĐẦU TƯ',
      savingsSub:          'TIẾT KIỆM & ĐẦU TƯ',
      incomeLabel:         'THU NHẬP',
      incomeSub:           'TỔNG THU NHẬP',
      expenseLabel:        'CHI PHÍ',
      expenseSub:          'TỔNG CHI PHÍ',
      cashWalletLabel:     'TIỀN MẶT',
      cashWalletSub:       'TIỀN MẶT TRONG TAY',
      bankAccountLabel:    'CHUYỂN KHOẢN',
      bankAccountSub:      'SỐ DƯ TÀI KHOẢN',
      uncategorizedLabel:  'CHƯA PHÂN LOẠI',
      uncategorizedSub:    'CẦN XEM XÉT',

      // Dashboard v2
      cfdTitle:            'Tổng quan tài chính',
      cfdHide:             'Ẩn số dư',
      cfdShow:             'Hiện số dư',
      cfdNetWorth:         'Tài sản ròng',
      cfdBank:             'Ngân hàng',
      cfdCash:             'Tiền mặt',
      cfdSavings:          'Tiết kiệm & đầu tư',
      cfdCashflow:         'Dòng tiền',
      cfdRemaining:        'Còn lại',
      cfdIncome:           'Thu nhập',
      cfdExpense:          'Chi tiêu',
      cfdSaved:            'Để dành',
      cfdUncategorized:    'Chưa phân loại',
      cfdNeedsReview:      'cần xem xét',
      cfdDebt:             'Nợ đang chờ thu',
      cfdPeriodDay:        '30 ngày gần nhất',
      cfdMonth:            'Tháng',
      cfdYear:             'Năm',
      cfdTrendMore:        'Chi tiết',
      cfdTrendLess:        'Thu gọn',
      cfdLast6:            '6 tháng gần nhất',
      cfdTargetLbl:        'Mục tiêu {t}%',
      cfdSaveRate6:        'Tỷ lệ để dành 6 tháng gần nhất',
      cfdPts:              'điểm',
      cfdVsMonth:          'so với',
      cfdMonthShort:       'T',
      cfdVsAvg3:           'so với trung bình 3 tháng',
      cfdMeetsTarget:      'Đạt mục tiêu {t}%',
      cfdBelowTarget:      'Còn thiếu {x} điểm tới mục tiêu {t}%',
      cfdBest6:            'Cao nhất trong 6 tháng',
      cfdWorst6:           'Thấp nhất trong 6 tháng',
      cfdNoData:           'Chưa đủ dữ liệu để so sánh',
      cfdPartial:          'Tạm tính đến ngày {d}, so sánh cùng số ngày',
      cfdWhy:              'Vì sao thay đổi so với {m} (cùng kỳ)',
      cfqLabel: 'Nhập nhanh', cfqPlaceholder: 'Gõ một hoặc nhiều khoản: phở 55k · grab 48k hôm qua · lương 20tr',
      cfqHint: 'Enter để lưu · Shift+Enter xuống dòng · Esc để xóa · nhiều khoản: ngăn bằng dấu phẩy hoặc xuống dòng · hiểu 35k, 1tr2, hôm qua, 5/10',
      cfqSave: 'Lưu', cfqExpense: 'Chi', cfqIncome: 'Thu', cfqToggleType: 'Đổi giữa thu và chi',
      cfqNeedAmount: 'Thêm số tiền, ví dụ 55k hoặc 1tr2', cfqUnsure: 'Chưa chắc nhóm, hãy kiểm tra',
      cfqAssumedK: 'Hiểu là {x}', cfqSaved: 'Đã thêm', cfqUndo: 'Hoàn tác', cfqUndone: 'Đã hoàn tác',
      cfqDate: 'Ngày', cfqCategory: 'Nhóm', cfqSource: 'Nguồn tiền', cfqSaveFail: 'Không lưu được, hãy kiểm tra lại',
      cfqPick: 'Chọn nhóm cho khoản này', cfqMore: 'Nhóm khác', cfqSaveN: 'Lưu {n} khoản', cfqRowsN: '{n} khoản', cfqMissAmt: 'Thiếu số tiền',
      cfqAddedN: 'Đã thêm {n} khoản', cfqLeft: 'còn {n} dòng cần sửa', cfqUndoAll: 'Hoàn tác tất cả', cfqIncludeRow: 'Lưu khoản này',
      cfqClear: 'Xóa',

      // Edit balance prompts & toasts
      editNetWorthTitle:   'Chỉnh sửa Tổng Tài Sản',
      editBankTitle:       'Chỉnh sửa số dư Ngân hàng',
      editCashTitle:       'Chỉnh sửa số dư Tiền mặt',
      editSavingsTitle:    'Chỉnh sửa Tiết kiệm & Đầu tư',
      promptNetWorth:      'Nhập Tổng Tài Sản mục tiêu (VND):',
      promptSavings:       'Nhập số dư Tiết kiệm / Đầu tư mục tiêu (VND):',
      promptBank:          'Nhập số dư Ngân hàng mục tiêu (VND):',
      promptCash:          'Nhập số dư Tiền mặt mục tiêu (VND):',
      toastNetWorth:       '✅ Tổng Tài Sản: ',
      toastSavings:        '✅ Tiết kiệm / Đầu tư: ',
      toastBank:           '✅ Số dư Ngân hàng: ',
      toastCash:           '✅ Số dư Tiền mặt: ',
      promptBudget:        'Nhập ngân sách tối đa cho tháng (VND)\n(Nhập 0 để xóa ngân sách hạng mục này):',
      // ── Budget Studio ──
      bsKind_fixed: 'Cố định',
      bsKind_flex: 'Linh hoạt',
      bsKind_goal: 'Mục tiêu',
      bsKindHint_fixed: 'Trả một lần mỗi tháng (nhà ở, học phí…). Không cảnh báo theo nhịp ngày.',
      bsKindHint_flex: 'Chi đều theo ngày (ăn uống, mua sắm…). Cảnh báo khi chi nhanh hơn nhịp của tháng.',
      bsKindHint_goal: 'Mức bạn muốn chạm tới (cho đi, phát triển bản thân…). Vượt mức không bị báo đỏ.',
      bsMonth: 'Tháng {m}/{y}',
      bsNoteGoalDone: 'Đạt mục tiêu',
      bsNoteGoalOver: ' · vượt {v}',
      bsNoteGoalLeft: 'Còn thiếu {v} để đạt mục tiêu',
      bsNoteOver: 'Vượt hạn mức {v}',
      bsNoteFixedPaid: 'Khoản cố định · đã thanh toán đủ',
      bsNoteFixedLeft: 'Khoản cố định · còn {v}',
      bsNoteFixedUnpaid: 'Khoản cố định · chưa thanh toán',
      bsNoteNoSpend: 'Chưa chi · an toàn {v}/ngày',
      bsNoteHit: 'Dự kiến chạm hạn mức ngày {d} · an toàn {v}/ngày',
      bsNoteProj: 'Dự kiến cuối tháng ≈ {p} · còn {l} ({v}/ngày)',
      bsNoteFuture: 'Chưa bắt đầu',
      bsNoteSurplus: 'Còn dư {v}',
      bsSparkAria: 'Chi tiêu 6 tháng gần nhất của hạng mục',
      bsStatCur: 'Đã chi tháng này',
      bsStatAvg: 'TB 3 tháng trước',
      bsStatPrev: 'Tháng trước',
      bsSparkCap: '6 tháng gần nhất',
      bsSparkLimit: ' · đường đứt = hạn mức',
      bsHintType: 'Gõ 1.4m, 500k hoặc 1.500.000',
      bsHintBad: 'Chưa hiểu số này — thử 1.4m, 500k hoặc 1.500.000',
      bsPreviewUsed: ' · đã dùng {p}% hạn mức này',
      bsAddTitle: 'Thêm ngân sách',
      bsPickCat: 'Chọn hạng mục trước',
      bsInvalid: 'Nhập hạn mức hợp lệ (lớn hơn 0)',
      bsSaved: 'Đã lưu ngân sách {n}: {v}',
      bsRemoveConfirm: 'Bấm lại để xóa',
      bsRemove: 'Xóa ngân sách',
      bsRemoved: 'Đã xóa ngân sách {n} của {m}',
      bsCategory: 'Hạng mục',
      bsChoose: '— Chọn hạng mục —',
      bsClose: 'Đóng',
      bsKicker: 'Budget Studio',
      bsLimitLabel: 'Hạn mức của tháng',
      bsQAvg: 'TB 3 tháng',
      bsQPrev: 'Như tháng trước',
      bsKindLabel: 'Loại hạng mục',
      bsFootNote: 'Áp dụng từ {m} và tự kế thừa sang các tháng sau. Các tháng trước giữ nguyên.',
      bsSetFor: 'Đặt ngân sách cho {n}',
      bsOverviewKicker: 'Ngân sách {m}',
      bsDayOf: 'Ngày {d}/{n} · ',
      bsLeft: 'Còn {v}',
      bsOverBy: 'Vượt {v}',
      bsToday: 'Hôm nay: ngày {d}/{n}',
      bsAddBtn: '＋ Thêm ngân sách hạng mục',
      bsXferTip: 'Chuyển tiết kiệm và thu hồi nợ không phải thu nhập hay chi phí thật',
      bsXferLabel: 'Không tính vào thu/chi',
      editBudgetTitle:     'Cài đặt ngân sách',

      // Chart & Heatmap
      chartTitle:          'THU NHẬP VÀ CHI PHÍ',
      chartIncome:         'Thu Nhập',
      chartExpense:        'Chi Phí',
      chartCash:           'Dòng tiền mặt',
      chartBank:           'Dòng ngân hàng',
      chartDay:            'Ngày',
      chartMonth:          'Tháng',
      chartYear:           'Năm',
      viewChart:           'Biểu đồ',
      viewHeatmap:         'Lịch nhiệt',
      cfcDay:              'Ngày',
      cfcPeriods:          '{n} kỳ',
      cfcTotalIn:          'Tổng thu',
      cfcTotalOut:         'Tổng chi',
      cfcNetFlow:          'Dòng tiền ròng',
      cfcLatest:           'Kỳ gần nhất',
      cfcLastExpense:      'Đã chi {label}',
      cfcAvgPerPeriod:     'TB {v} / kỳ',
      cfcPeak:             'Cao nhất {label} · {v}',
      cfcSavingsRate:      'Tỷ lệ để dành {v}',
      cfcVsPrev:           'so với kỳ trước',
      cfcOngoing:          'đang diễn ra',
      cfcNet:              'Ròng',
      cfcAvgExpense:       'Chi trung bình',
      cfcCash:             'Tiền mặt',
      cfcBank:             'Ngân hàng',
      cfcRate:             'Tỷ lệ để dành',
      cfcEmptyTitle:       'Chưa có dữ liệu để vẽ biểu đồ',
      cfcEmptyHint:        'Hãy thêm vài giao dịch, xu hướng thu chi sẽ hiện ở đây.',
      cfcHint:             'Bấm vào chú giải để ẩn/hiện · cột sáng = kỳ bạn đang xem',
      cfcAria:             'Biểu đồ thu nhập và chi phí, {n} kỳ',
      heatmapDailyLimit:   'Hạn mức:',
      heatmapPerDay:       '/ ngày',
      heatmapLevel0:       'An toàn',
      heatmapLevel1:       'Dưới 50%',
      heatmapLevel2:       '50-100%',
      heatmapLevel3:       'Vượt hạn',
      heatmapTotalSpent:   'Tổng chi:',
      heatmapTopCategory:  'Hạng mục chính:',
      heatmapNoExpense:    'Không chi tiêu',
      heatmapPrevMonth:    'Tháng trước',
      heatmapNextMonth:    'Tháng sau',
      heatmapThisMonth:    'Tháng này',
      heatmapPickMonth:    'Chọn tháng',
      heatmapPrevYear:     'Năm trước',
      heatmapNextYear:     'Năm sau',
      heatmapHasData:      'Có chi tiêu',

      // Action bar
      addTx:               'Thêm Giao Dịch',
      importXlsx:          'Nhập dữ liệu',
      exportXlsx:          'Xuất file Excel',

      // Ledger
      categoryToggle:      '📊 Thống kê chi tiết',
      categoryTitle:       'HẠNG MỤC CHI TIÊU',
      tabLedger:           'Lịch sử',
      tabStats:            'Thống kê',
      cfSubLedger:         'Sổ giao dịch',
      cfSubAnalytics:      'Phân tích',
      cfSubPlanning:       'Mục tiêu & Công nợ',
      cfSubAI:             'Trợ lý AI',
      cfSubNavLabel:       'Các mục quản lý dòng tiền',
      addTxShort:          'Thêm chi tiết',
      breakdownIncome:     '⬆ Thu Nhập',
      breakdownExpense:    '⬇ Chi Phí',

      // Table & Filters
      thDate:              'Ngày',
      thDesc:              'Mô tả',
      thCat:               'Hạng mục',
      thAmt:               'Số tiền',
      labelDateFrom:       'Từ',
      labelDateTo:         'Đến',
      sortNewest:          'Mới nhất trước',
      sortOldest:          'Cũ nhất trước',
      sortHighest:         'Cao nhất trước',
      sortLowest:          'Thấp nhất trước',
      sortNone:            'Không sắp xếp',
      labelKeyword:        'Từ khóa',
      labelSelectCategories: 'Chọn hạng mục',
      labelMin:            'Tối thiểu (VND)',
      labelMax:            'Tối đa (VND)',
      placeholderKeyword:  'Tìm kiếm mô tả...',
      btnClear:            'Xóa bộ lọc',
      btnApply:            'Áp dụng',
      noFilterMatch:       'Không tìm thấy giao dịch nào khớp với bộ lọc.',
      noCategoryData:      'Không có dữ liệu hạng mục trong tháng này.',
      noTxYet:             'Chưa có giao dịch nào.',
      noTxHint:            'Nhấn <strong>Thêm Giao Dịch</strong> để bắt đầu theo dõi.',
      txCount_zero:        '0 mục',
      txCount_one:         '1 mục',
      txCount_other:       'mục',
      btnEditTx:           'Chỉnh sửa',
      btnDeleteTx:         'Xóa',

      // Modal
      modalTitle:          'Thêm Giao Dịch',
      modalTitleEdit:      'Sửa Giao Dịch',
      tabExpense:          'Chi Phí',
      tabIncome:           'Thu Nhập',
      tabTransfer:         'Chuyển ví',
      labelFrom:           'Từ ví',
      labelTo:             'Đến ví',
      walletBank:          'Ngân hàng',
      walletCash:          'Tiền mặt',
      walletSavings:       'Tiết kiệm',
      walletUncategorized: 'Chưa phân loại',
      transferSwap:        'Đổi chiều',
      transferHint:        'Chuyển tiền giữa các ví của bạn. Không tính là thu nhập hay chi phí.',
      transferSame:        'Hãy chọn hai ví khác nhau.',
      transferLow:         'Ví {wallet} chỉ còn {n} — vẫn có thể lưu.',
      cfqTransfer:         'Chuyển ví',
      legDepositWallet:    '🐷 Chuyển vào tiết kiệm',
      legDepositPool:      '🐷 Nhận vào quỹ tiết kiệm',
      legWithdrawWallet:   '🐷 Rút từ tiết kiệm',
      legWithdrawPool:     '🐷 Rút khỏi quỹ tiết kiệm',
      migrationDone:       'Đã gộp {n} giao dịch tiết kiệm thành các lệnh chuyển ví',
      labelAmount:         'Số tiền (VND)',
      labelDate:           'Ngày',
      labelDesc:           'Mô tả',
      labelCategory:       'Hạng mục',
      labelSource:         'Nguồn',
      sourceUncategorized: 'Chưa phân loại',
      sourceCash:          'Tiền mặt',
      sourceBank:          'Chuyển khoản',
      sourceSavings:       'Tiết kiệm',
      placeholderDesc:     'VD: Bún bò, Grab, Sách Clean Code...',
      btnCancel:           'Hủy',
      btnSave:             'Lưu',

      // Import / Export
      importNoRows:        'Không tìm thấy dòng dữ liệu hợp lệ (tất cả',
      importRowsInvalid:   'dòng không hợp lệ).',
      importSuccess:       'Đã nhập',
      importSuccess1:      'giao dịch (đã thay thế toàn bộ dữ liệu cũ).',
      importSkipped:       'Bỏ qua',
      importInvalidRows:   'dòng không hợp lệ.',
      importSkippedSheets: 'Bỏ qua sheet:',
      importFailed:        'Nhập thất bại — kiểm tra console để biết chi tiết.',
      importNotLoaded:     'Thư viện XLSX chưa được tải.',
      exportEmpty:         'Không có giao dịch nào để xuất.',
      exportFailed:        'Xuất file thất bại — vui lòng thử lại.',

      // AI Financial Advisor & Key Modal
      aiHeaderTitle:          'Cố vấn Tài chính AI',
      aiStatusReady:          'Sẵn sàng',
      aiStatusBusy:           'Đang phân tích…',
      aiStatusBg:             'Đang phân tích… (tiếp tục ở nền)',
      aiNewChat:              'Cuộc trò chuyện mới',
      aiSettingsTitle:        'Cài đặt API Key',
      aiInsightTag:           'Nhận định',
      aiInsightAnalyzing:     'Đang phân tích dữ liệu chi tiêu tháng này…',
      aiTabPlan:              'Kế hoạch chi tiêu',
      aiTabChat:              'Hỏi đáp AI',
      aiChatPlaceholder:      'Hỏi về chi tiêu, ngân sách, mục tiêu tiết kiệm…',
      aiBtnSend:              'Gửi',
      aiBtnStop:              'Dừng',
      aiAskBtn:               'Hỏi AI',
      aiKeyModalTitle:        '🔑 Quản lý AI API Key',
      aiKeyGeminiLabel:       'Gemini API Key',
      aiKeyGeminiPlaceholder: 'Nhập Gemini API Key...',
      aiKeyNvidiaLabel:       'Nvidia NIM API Key',
      aiKeyNvidiaPlaceholder: 'Nhập Nvidia NIM API Key...',
      aiKeySave:              'Lưu Keys',
      aiKeyClear:             'Xóa Keys',
      aiKeyClose:             'Đóng'
    }
  };

  // ══════════════════════════════════════════════════════════════
  // POCKET DEBT I18N DICTIONARY
  // ══════════════════════════════════════════════════════════════

  var POCKET_DEBT_I18N = {
    vi: {
      debtSummaryTitle:     'SỔ NỢ BỎ TÚI',
      debtSummarySub:       'Tổng tiền đang cho mượn',
      totalPendingDebt:     'Tổng nợ đang chờ thu',
      ledgerTitle:          'DANH SÁCH NỢ',
      colDebtor:            'Người mượn',
      colAmount:            'Số tiền',
      colDateBorrowed:      'Ngày mượn',
      colExpectedReturn:    'Ngày hẹn trả',
      colStatus:            'Trạng thái',
      colActions:           'Thao tác',
      statusPending:        'Đang chờ',
      statusPaid:           'Đã trả',
      statusOverdue:        'Quá hạn',
      btnMarkPaid:          'Đã trả',
      btnAddDebt:           'Thêm nợ mới',
      btnDelete:            'Xóa',
      btnEdit:              'Chỉnh sửa',
      modalTitle:           'Thêm khoản nợ mới',
      labelDebtorName:      'Tên người mượn',
      labelAmount:          'Số tiền (VND)',
      labelDateBorrowed:    'Ngày mượn',
      labelExpectedReturn:  'Ngày hẹn trả',
      labelNote:            'Ghi chú',
      placeholderDebtor:    'VD: Anh Minh, Chị Lan...',
      placeholderAmount:    '0',
      placeholderNote:      'VD: Mượn tiền ăn trưa, Mượn cấp bách...',
      btnCancel:            'Hủy',
      btnSave:              'Lưu',
      modalTitleEdit:       'Sửa Thông Tin Nợ',
      confirmMarkPaid:      'Đánh dấu "{name}" đã trả nợ {amount}?',
      confirmAddToIncome:   'Bạn có muốn thêm khoản nợ này vào Thu nhập CashFlow dưới danh mục "Thu nợ"?',
      confirmDelete:        'Xóa khoản nợ của "{name}" ({amount})?',
      toastDebtAdded:       '✅ Đã thêm khoản nợ: {name} - {amount}',
      toastDebtPaid:        '✅ Đã đánh dấu đã trả: {name} - {amount}',
      toastDebtDeleted:     '✅ Đã xóa khoản nợ: {name}',
      toastIncomeAdded:     '✅ Đã thêm vào Thu nhập: Thu nợ từ {name}',
      toastRecoveryDone:    '✅ Đã thu nợ {amount} vào {wallet}',
      noDebtsYet:           'Chưa có khoản nợ nào.',
      noDebtsHint:          'Nhấn <strong>Thêm nợ mới</strong> để bắt đầu theo dõi.',
      historyTitle:         'LỊCH SỬ ĐÃ TRẢ',
      toggleHistory:        'Xem lịch sử',
      emptyHistory:         'Chưa có khoản nợ nào được trả.',
      btnClose:             'Đóng',
      metaBorrowed:         'Mượn: ',
      metaPaid:             'Trả: ',
      recoveryTitle:        'THU HỒI NỢ',
      labelRecoverySource:  'Nguồn nhận tiền',
      optionCash:           'Tiền mặt (Cash)',
      optionBank:           'Chuyển khoản (Bank)',
      hintRecoveryNoIncome: 'Tiền nợ sẽ được cộng vào ví bạn chọn. Loại này <strong>không tính vào Thu nhập</strong>.',
      btnConfirm:           'Xác nhận',
      // Cho vay: trừ tiền ví + lãi
      labelLendSource:      'Trừ tiền từ',
      optionLendBank:       'Chuyển khoản (Bank)',
      optionLendCash:       'Tiền mặt (Cash)',
      optionLendNone:       'Không trừ ví (ghi lại nợ cũ)',
      hintLend:             'Số tiền cho vay sẽ <strong>trừ khỏi ví đã chọn</strong> và không tính là Chi tiêu.',
      labelInterest:        'Tiền lãi (không bắt buộc)',
      placeholderInterest:  'VD: 5 hoặc 50000',
      optInterestPct:       '% trên gốc',
      optInterestFixed:     'Số tiền (₫)',
      interestPreview:      'Lãi dự kiến: {interest} · Tổng thu về: {total}',
      labelInterestCollect: 'Tiền lãi thu được',
      hintInterestCollect:  'Lãi được ghi vào <strong>Thu nhập</strong>. Để 0 nếu không có lãi.',
      recoveryTotal:        'Gốc {principal} + lãi {interest} = {total} vào ví',
      dlLendFrom:           'Trừ từ',
      dlLendBank:           'Bank',
      dlLendCash:           'Tiền mặt',
      dlLendNone:           'Không trừ ví',
      dlInterest:           'Lãi',
      dlTotalBack:          'Tổng thu',
      toastLentFrom:        '💸 Đã trừ {amount} từ {wallet}',
      descLend:             'Cho vay: ',
      descInterest:         'Lãi cho vay: ',

      // Sổ nợ v2
      dlFiltersLabel: 'Lọc theo trạng thái', dlFilterAll: 'Tất cả', dlFilterOverdue: 'Quá hạn', dlFilterSoon: 'Sắp đến hạn', dlFilterPaid: 'Đã trả',
      dlSearch: 'Tìm theo tên hoặc ghi chú', dlSortLabel: 'Sắp xếp', dlSortDue: 'Hạn gần nhất', dlSortAmount: 'Số tiền lớn nhất', dlSortNew: 'Mới thêm',
      dlStatPending: 'Đang chờ thu', dlStatOverdue: 'Quá hạn', dlStatSoon: 'Đến hạn trong 7 ngày', dlStatCollected: 'Đã thu tháng này', dlCount: '{n} khoản',
      dlOverdueDays: 'Quá hạn {n} ngày', dlDueToday: 'Đến hạn hôm nay', dlDueIn: 'Còn {n} ngày', dlPaidOn: 'Đã thu {d}',
      dlBorrowed: 'Ngày mượn', dlDueDate: 'Hạn trả', dlHeldDays: 'Đã mượn {n} ngày', dlNoNote: 'Không có ghi chú',
      dlProgress: 'Thời gian từ ngày mượn đến hạn trả', dlNoResult: 'Không có khoản nợ nào khớp bộ lọc',
      dlDeleted: 'Đã xóa khoản nợ của {name}', dlUndo: 'Hoàn tác', dlUndone: 'Đã hoàn tác', dlPaidDone: 'Đã ghi nhận thu {amount} từ {name}',
      dlSortName: 'Tên A–Z', dlSubtitle: 'dự kiến thu về · {n} khoản đang chờ', dlPrincipal: 'Số tiền gốc', dlHeldLabel: 'Thời gian cho mượn', dlDaysUnit: '{n} ngày', dlNoteLabel: 'Ghi chú',
      // Form thêm/sửa nợ v3
      dfSecBorrower: 'Người vay', dfSecLoan: 'Nguồn tiền & lãi', dfSecSchedule: 'Thời hạn thu hồi', dfQuick: 'Chọn nhanh',
      dfAvailable: 'Số dư khả dụng', dfLeft: 'Còn lại', dfShort: 'Thiếu {n}', dfWalletNone: 'Không trừ ví — chỉ ghi lại khoản nợ đã có.',
      dfSegPct: 'Theo %', dfSegFixed: 'Cố định ₫', dfInterestIs: 'Tiền lãi: {interest}', dfDueIn: 'Hạn sau',
      dfTerm: 'Kỳ hạn {n} ngày', dfTermSame: 'Thu trong ngày', dfChipDays: '+{n} ngày', dfChipMonths: '+{n} tháng', dfChipMonth: '+1 tháng',
      dfErrDebtor: 'Nhập tên người mượn.', dfErrAmount: 'Nhập số tiền lớn hơn 0.', dfErrDateBorrowed: 'Chọn ngày mượn.',
      dfErrDateReturn: 'Chọn hạn trả.', dfErrDateOrder: 'Hạn trả không được trước ngày mượn.',
      dfSumTitle: 'Tóm tắt khoản vay', dfSumEmpty: 'Nhập số tiền để xem tóm tắt.', dfSumPrincipal: 'Tiền gốc', dfSumInterest: 'Tiền lãi',
      dfSumTotal: 'Tổng thu về', dfSumDue: 'Hạn trả'
    },
    en: {
      debtSummaryTitle:     'POCKET DEBT',
      debtSummarySub:       'Total Money Lent Out',
      totalPendingDebt:     'Total Pending Debt',
      ledgerTitle:          'DEBT LEDGER',
      colDebtor:            'Debtor',
      colAmount:            'Amount',
      colDateBorrowed:      'Borrowed Date',
      colExpectedReturn:    'Expected Return',
      colStatus:            'Status',
      colActions:           'Actions',
      statusPending:        'Pending',
      statusPaid:           'Paid',
      statusOverdue:        'Overdue',
      btnMarkPaid:          'Mark Paid',
      btnAddDebt:           'Add New Debt',
      btnDelete:            'Delete',
      btnEdit:              'Edit',
      modalTitle:           'Add New Debt',
      labelDebtorName:      'Debtor Name',
      labelAmount:          'Amount (VND)',
      labelDateBorrowed:    'Date Borrowed',
      labelExpectedReturn:  'Expected Return',
      labelNote:            'Note',
      placeholderDebtor:    'e.g. John, Sarah...',
      placeholderAmount:    '0',
      placeholderNote:      'e.g. Lunch money, Emergency loan...',
      btnCancel:            'Cancel',
      btnSave:              'Save',
      modalTitleEdit:       'Edit Debt Info',
      confirmMarkPaid:      'Mark "{name}" as paid ({amount})?',
      confirmAddToIncome:   'Add this debt to CashFlow Income as "Debt Collection"?',
      confirmDelete:        'Delete debt from "{name}" ({amount})?',
      toastDebtAdded:       '✅ Added debt: {name} - {amount}',
      toastDebtPaid:        '✅ Marked paid: {name} - {amount}',
      toastDebtDeleted:     '✅ Deleted debt: {name}',
      toastIncomeAdded:     '✅ Added to Income: Debt collection from {name}',
      toastRecoveryDone:    '✅ Recovered {amount} into {wallet}',
      noDebtsYet:           'No debts yet.',
      noDebtsHint:          'Click <strong>Add New Debt</strong> to start tracking.',
      historyTitle:         'PAID HISTORY',
      toggleHistory:        'View History',
      emptyHistory:         'No paid debts yet.',
      btnClose:             'Close',
      metaBorrowed:         'Borrowed: ',
      metaPaid:             'Paid: ',
      recoveryTitle:        'DEBT RECOVERY',
      labelRecoverySource:  'Destination Wallet',
      optionCash:           'Cash (Physical)',
      optionBank:           'Bank Transfer',
      hintRecoveryNoIncome: 'Money will be added to selected wallet. This does <strong>not count as Income</strong>.',
      btnConfirm:           'Confirm',
      // Lending: deduct wallet + interest
      labelLendSource:      'Deduct from',
      optionLendBank:       'Bank Transfer',
      optionLendCash:       'Cash (Physical)',
      optionLendNone:       'Do not deduct (record old loan)',
      hintLend:             'The loan amount will be <strong>deducted from the selected wallet</strong> and is not counted as Expense.',
      labelInterest:        'Interest (optional)',
      placeholderInterest:  'e.g. 5 or 50000',
      optInterestPct:       '% of principal',
      optInterestFixed:     'Fixed amount (₫)',
      interestPreview:      'Expected interest: {interest} · Total back: {total}',
      labelInterestCollect: 'Interest received',
      hintInterestCollect:  'Interest is recorded as <strong>Income</strong>. Leave 0 if none.',
      recoveryTotal:        'Principal {principal} + interest {interest} = {total} into wallet',
      dlLendFrom:           'Deducted from',
      dlLendBank:           'Bank',
      dlLendCash:           'Cash',
      dlLendNone:           'Not deducted',
      dlInterest:           'Interest',
      dlTotalBack:          'Total back',
      toastLentFrom:        '💸 Deducted {amount} from {wallet}',
      descLend:             'Loan to ',
      descInterest:         'Loan interest: ',

      // Debt ledger v2
      dlFiltersLabel: 'Filter by status', dlFilterAll: 'All', dlFilterOverdue: 'Overdue', dlFilterSoon: 'Due soon', dlFilterPaid: 'Paid',
      dlSearch: 'Search by name or note', dlSortLabel: 'Sort', dlSortDue: 'Nearest due date', dlSortAmount: 'Largest amount', dlSortNew: 'Recently added',
      dlStatPending: 'Pending', dlStatOverdue: 'Overdue', dlStatSoon: 'Due within 7 days', dlStatCollected: 'Collected this month', dlCount: '{n} items',
      dlOverdueDays: 'Overdue {n} days', dlDueToday: 'Due today', dlDueIn: '{n} days left', dlPaidOn: 'Paid {d}',
      dlBorrowed: 'Borrowed', dlDueDate: 'Due', dlHeldDays: 'Borrowed {n} days', dlNoNote: 'No note',
      dlProgress: 'Time from borrowed date to due date', dlNoResult: 'No debts match this filter',
      dlDeleted: 'Deleted debt from {name}', dlUndo: 'Undo', dlUndone: 'Undone', dlPaidDone: 'Recorded {amount} collected from {name}',
      dlSortName: 'Name A–Z', dlSubtitle: 'expected back · {n} pending', dlPrincipal: 'Principal', dlHeldLabel: 'Time lent', dlDaysUnit: '{n} days', dlNoteLabel: 'Note',
      // Debt form v3
      dfSecBorrower: 'Borrower', dfSecLoan: 'Funding & interest', dfSecSchedule: 'Repayment schedule', dfQuick: 'Quick pick',
      dfAvailable: 'Available', dfLeft: 'Left', dfShort: 'Short by {n}', dfWalletNone: 'No wallet deduction — records an existing loan only.',
      dfSegPct: 'By %', dfSegFixed: 'Fixed ₫', dfInterestIs: 'Interest: {interest}', dfDueIn: 'Due in',
      dfTerm: 'Term: {n} days', dfTermSame: 'Same-day repayment', dfChipDays: '+{n} days', dfChipMonths: '+{n} months', dfChipMonth: '+1 month',
      dfErrDebtor: 'Enter the debtor name.', dfErrAmount: 'Enter an amount greater than 0.', dfErrDateBorrowed: 'Pick the borrowed date.',
      dfErrDateReturn: 'Pick the return date.', dfErrDateOrder: 'Return date cannot be before the borrowed date.',
      dfSumTitle: 'Loan summary', dfSumEmpty: 'Enter an amount to see the summary.', dfSumPrincipal: 'Principal', dfSumInterest: 'Interest',
      dfSumTotal: 'Total back', dfSumDue: 'Due'
    }
  };

  function _pd_t(key) {
    var lang = _getCFLang();
    var dict = POCKET_DEBT_I18N[lang] || POCKET_DEBT_I18N['vi'];
    return dict[key] || (POCKET_DEBT_I18N['vi'][key] || key);
  }

  function _getCFLang() {
    if (typeof app !== 'undefined' && app.getLanguage) {
      return app.getLanguage();
    }
    var stored = null;
    try { stored = localStorage.getItem('hub_system_language'); } catch (_) {}
    if (stored === 'en' || stored === 'vi') return stored;
    try { stored = localStorage.getItem('hubos_lang'); } catch (_) {}
    if (stored === 'en' || stored === 'vi') return stored;
    try { stored = localStorage.getItem('hub_lang'); } catch (_) {}
    if (stored === 'en' || stored === 'vi') return stored;
    return 'vi';
  }

  function _t(key) {
    var lang = _getCFLang();
    var dict = CASHFLOW_I18N[lang] || CASHFLOW_I18N['vi'];
    return dict[key] || (CASHFLOW_I18N['vi'][key] || key);
  }

  // ── Private state ──
  let _container     = null;
  let _data          = null;   // { transactions: [], balanceSnapshots: [], startingBalance: 0 }
  let _cashFlowMeta = {        // Cloud-synced meta: netWorthOffset, savingsBalance, initBank, initCash
    netWorthOffset: 0,
    savingsBalance: 0,
    initBank: 0,
    initCash: 0,
    budgets: {},                // (legacy) Category budget limits: { categoryId: amount }
    budgetPlans: {},            // Monthly budgets: { "YYYY-MM": { categoryId: { limit, kind } } }
    dailyLimits: {}             // Daily expense limits per month: { "YYYY-MM": amount }
  };

  // ═══════════════════════════════════════════════════════════════
  // CENTRALIZED TABLE FILTER STATE — Data Pipeline Architecture
  // ═══════════════════════════════════════════════════════════════
  // Single source of truth for all column filters.
  // Each column gets its own namespace; pipelines compose without conflict.
  // Extensible: description, category, amount can be added later.
  let _txTableState = {
    date: { from: null, to: null, sort: 'desc' },
    description: { keyword: '' },
    category: { selected: [] },
    amount: { min: null, max: null, sort: null }
  };
  let _isDataLoaded  = false;
  let _sessionLoaded = false;  // Prevent re-fetch on tab switch
  let _isOfflineMode = false;  // CRITICAL: true when cloud unreachable + no local cache.
                               // Prevents auto-save of empty data over cloud truth.
  let _activeTab     = 'expense';  // 'expense' | 'income'
  let _currentMonth  = null;  // { year: 2026, month: 3 }
  let _overlay       = null;
  let _modal         = null;
  let _chart         = null;
  let _chartFilter   = 'month';  // 'day' | 'picker' | 'month' | 'year'
  let _heatmapView   = 'chart';  // 'chart' | 'heatmap'

  // ── Bound handlers for cleanup ──
  let _boundKeydown = null;

  // ── Edit state ──
  let _editingTxId   = null;  // Current transaction being edited, or null
  let _editingDebtId = null;  // Current debt being edited, or null

  // ============================================================
  //   AI ADVISOR PERSISTENT STATE
  //   Survives destroy()/render() cycles, enables background execution
  // ============================================================

  // Các model Gemini người dùng có thể chọn (hiển thị trong ô chọn model riêng của Gemini)
  const _GEMINI_MODEL_OPTIONS = [
    { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
    { id: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash' },
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' }
  ];
  const _GEMINI_DEFAULT_MODEL = 'gemini-3.7-flash';

  function _aiSafeGeminiModel(id) {
    return _GEMINI_MODEL_OPTIONS.some(function (m) { return m.id === id; }) ? id : _GEMINI_DEFAULT_MODEL;
  }
  function _aiGeminiLabel(id) {
    var f = _GEMINI_MODEL_OPTIONS.filter(function (m) { return m.id === id; })[0];
    return f ? f.label : id;
  }
  // Thứ tự thử: model người dùng chọn trước, nếu quá tải thì sang các model còn lại (mới nhất trước)
  function _aiGeminiOrder() {
    var chosen = _aiSafeGeminiModel(_aiState.geminiModel);
    var rest = _GEMINI_MODEL_OPTIONS.map(function (m) { return m.id; }).filter(function (id) { return id !== chosen; }).reverse();
    return [chosen].concat(rest);
  }

  let _aiState = {
    provider: 'gemini',              // Persisted in localStorage
    geminiModel: _GEMINI_DEFAULT_MODEL, // Model Gemini đang chọn (persisted)
    usedGeminiModel: null,           // Model Gemini thực tế đã trả lời lần gần nhất
    isLoading: false,                // Programmatic flag
    currentResponse: '',             // Last complete response (markdown)
    conversationHistory: [],         // [{ role, content, timestamp }]
    lastPrompt: '',                  // Last user query
    abortController: null,           // Active request AbortController
    lastError: null,                 // Last error for retry UI
    requestId: 0,                    // For deduplication
    tab: 'plan',                     // 'plan' | 'chat' (persisted)
    userAborted: false,              // User pressed Stop
    _loadingTimer: null
  };

  function _loadAIState() {
    try {
      const saved = localStorage.getItem('hub_cf_ai_state');
      if (saved) {
        const parsed = JSON.parse(saved);
        _aiState.provider = parsed.provider || 'gemini';
        _aiState.geminiModel = _aiSafeGeminiModel(parsed.geminiModel);
        _aiState.conversationHistory = parsed.conversationHistory || [];
        _aiState.currentResponse = parsed.currentResponse || '';
        _aiState.tab = parsed.tab === 'chat' ? 'chat' : 'plan';
        // Don't restore isLoading from disk — check in-flight request instead
      }
    } catch (_) {}
    _cvInit();
  }

  function _saveAIState() {
    try {
      localStorage.setItem('hub_cf_ai_state', JSON.stringify({
        provider: _aiState.provider,
        geminiModel: _aiState.geminiModel,
        conversationHistory: _aiState.conversationHistory.slice(-60),
        currentResponse: _aiState.currentResponse,
        tab: _aiState.tab
      }));
    } catch (_) {}
    _cvSyncActive();
  }

  // ============================================================
  //   DEFAULT DATA
  // ============================================================

  function _defaultData() {
    return {
      startingBalance: 0,
      balanceSnapshots: [],  // { year, month, accountId, amount }
      transactions: [],       // { id, type, amount, day, month, year, desc, category, source, createdAt }
      debts: [],              // { id, debtorName, amount, dateBorrowed, expectedReturnDate, status, note, paidAt, createdAt }
      goals: []               // { id, name, icon, target, deadline, status, contribs: [{ id, amount, date, wallet, txIds, note }] }
    };
  }

  // ============================================================
  //   STORAGE — Cloud-first via HubDB (no localStorage fallback)
  // ============================================================

  /** Async load from HubDB.
   *
   *  ═══ SAFE INITIALIZATION LOGIC ═══
   *
   *  1. Firestore first (source of truth).
   *  2. If Firestore fails → IndexedDB (durable cache).
   *  3. If IndexedDB also empty/fails → localStorage.
   *  4. If EVERYTHING fails → set _isOfflineMode = true
   *     and DO NOT auto-save. An empty _defaultData()
   *     is held in memory for the UI, but it will NEVER
   *     be persisted automatically — only when the user
   *     explicitly adds a transaction or imports data.
   *
   *  Previously: load failed → _defaultData() → debounced
   *  persist wrote empty transactions array to cloud,
   *  wiping the user's data. This CANNOT happen anymore.
   */
  var _cfLiveUnsub = null;
  var _cfApplyingRemote = false;

  function _cfApplyRemoteUpdate(ev) {
    if (!ev || !_isDataLoaded) return;
    var mounted = !!(_container && _container.querySelector('.hub-cf-dashboard'));
    if (ev.type === 'data' && ev.data && Array.isArray(ev.data.transactions)) {
      var nextSig = '';
      var curSig = '';
      try {
        nextSig = JSON.stringify(ev.data);
        curSig = JSON.stringify(_data);
      } catch (_) {}
      if (nextSig && nextSig === curSig) return;
      _cfApplyingRemote = true;
      try {
        _data = ev.data;
        _ensureDefault();
        _migrationPending = false;
        _migrationCount = 0;
        _isOfflineMode = false;
        _sessionLoaded = true;
        if (mounted) {
          _renderAllViews();
          if (typeof _updateChart === 'function') _updateChart();
        }
      } finally {
        _cfApplyingRemote = false;
      }
    } else if (ev.type === 'meta' && ev.meta && typeof ev.meta === 'object') {
      var nextMeta = {
        netWorthOffset: Number(ev.meta.netWorthOffset) || 0,
        savingsBalance: Number(ev.meta.savingsBalance) || 0,
        initBank: Number(ev.meta.initBank) || 0,
        initCash: Number(ev.meta.initCash) || 0,
        budgets: ev.meta.budgets || {},
        budgetPlans: ev.meta.budgetPlans || {},
        dailyLimits: ev.meta.dailyLimits || {}
      };
      var nextMSig = '';
      var curMSig = '';
      try {
        nextMSig = JSON.stringify(nextMeta);
        curMSig = JSON.stringify(_cashFlowMeta);
      } catch (_) {}
      if (nextMSig && nextMSig === curMSig) return;
      _cfApplyingRemote = true;
      try {
        _cashFlowMeta.netWorthOffset = nextMeta.netWorthOffset;
        _cashFlowMeta.savingsBalance = nextMeta.savingsBalance;
        _cashFlowMeta.initBank = nextMeta.initBank;
        _cashFlowMeta.initCash = nextMeta.initCash;
        _cashFlowMeta.budgets = nextMeta.budgets;
        _cashFlowMeta.budgetPlans = nextMeta.budgetPlans;
        _cashFlowMeta.dailyLimits = nextMeta.dailyLimits;
        if (mounted) {
          _renderAllViews();
          if (typeof _updateChart === 'function') _updateChart();
        }
      } finally {
        _cfApplyingRemote = false;
      }
    }
  }

  function _cfEnsureLiveSync() {
    if (_cfLiveUnsub) return;
    if (typeof HubDB !== 'undefined' && typeof HubDB.subscribeCashFlow === 'function') {
      _cfLiveUnsub = HubDB.subscribeCashFlow(_cfApplyRemoteUpdate);
    }
  }

  async function _loadData() {
    if (_sessionLoaded && _data) return;

    // Show loading state immediately
    console.log('[CashFlow] Loading data from Firebase...');

    // ── 1. Load BOTH data and meta in parallel from HubDB ──
    // NO FALLBACKS — use the REAL functions from database.js.
    // If they throw, let the error bubble up so we see it in console.
    var loaded = await HubDB.loadCashFlowData();
    var meta = await HubDB.loadCashFlowMeta();

    // ── 2. Apply meta FIRST (loadCashFlowMeta returns defaults if missing) ──
    _cashFlowMeta.netWorthOffset = meta.netWorthOffset;
    _cashFlowMeta.savingsBalance = meta.savingsBalance;
    _cashFlowMeta.initBank = meta.initBank;
    _cashFlowMeta.initCash = meta.initCash;
    _cashFlowMeta.budgets = meta.budgets || {};
    _cashFlowMeta.budgetPlans = meta.budgetPlans || {};
    _cashFlowMeta.dailyLimits = meta.dailyLimits || {};

    // ── 3. Initialize state based on transaction load result ──
    if (loaded && Array.isArray(loaded.transactions)) {
      // Data found (from cloud, IndexedDB, or localStorage)
      _data = loaded;
      _ensureDefault();
      _isDataLoaded = true;
      _isOfflineMode = false;
    } else {
      // ═══ NO DATA FOUND ANYWHERE ═══
      // This is either:
      //   a) First-ever login (genuinely empty) — OR —
      //   b) Cloud unreachable AND no local cache (the data-loss bug)
      //
      // We CANNOT distinguish these two cases without a cloud round-trip.
      // The safe move: enter offline mode, show an empty ledger, and
      // NEVER auto-save. Only an explicit user action (Add Transaction,
      // Import) will break the seal and persist data.

      _isOfflineMode = true;
      _data = _defaultData();
      _ensureDefault();
      _isDataLoaded = true;
      _sessionLoaded = false; // allow one retry next time the tab activates

      console.warn('[CashFlow] ⚠️ ENTERED OFFLINE MODE — cloud unreachable, no local cache.');
      console.warn('[CashFlow]    Auto-save is DISABLED until user performs a write action.');
    }

    // ── Migration vừa gộp giao dịch → lưu lại + báo cho người dùng ──
    if (_migrationPending && !_isOfflineMode) {
      _migrationPending = false;
      _glBackup();
      _debouncedPersist();
      var _mc = _migrationCount; _migrationCount = 0;
      setTimeout(function () { _showToast(_t('migrationDone').replace('{n}', _mc)); }, 600);
    }

    _sessionLoaded = true;
    _cfEnsureLiveSync();
    console.log('[CashFlow] Data loaded successfully. Meta:', _cashFlowMeta);
  }

  /** ═══ SAFE PERSIST: Never auto-save when in offline mode ═══
   *
   *  If _isOfflineMode is true and the data is empty (0 transactions),
   *  we REFUSE to persist — we can't distinguish "new user" from
   *  "browser restored tab before network came back." Persisting
   *  now would overwrite cloud data with an empty array.
   *
   *  The seal is broken when the user explicitly writes (add transaction
   *  or import). At that point _isOfflineMode flips off and persists
   *  are allowed.
   */
  async function _persist() {
    if (_cfApplyingRemote) return;
    if (!_isDataLoaded) return;

    // ═══ GUARD: Offline-mode empty data = DO NOT SAVE ═══
    if (_isOfflineMode && _data && Array.isArray(_data.transactions) && _data.transactions.length === 0) {
      console.warn('[CashFlow] BLOCKED auto-save — offline mode, no transactions. Cloud data is protected.');
      return;
    }

    // Once the user has data, they've broken the seal — allow future saves
    if (_isOfflineMode && _data && Array.isArray(_data.transactions) && _data.transactions.length > 0) {
      _isOfflineMode = false;
    }

    try {
      if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowData === 'function') {
        await HubDB.saveCashFlowData(_data);
      }
    } catch (_) {}
  }

  /** Persist trực tiếp cho meta (dùng khi import để đảm bảo lưu xong trước khi xong). */
  async function _persistMeta() {
    if (_cfApplyingRemote) return;
    try {
      if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
        await HubDB.saveCashFlowMeta(_cashFlowMeta);
      }
    } catch (_) {}
  }

  /** Debounced persist for meta (netWorthOffset, savingsBalance, initBank, initCash).
   *  Meta writes are lightweight — no offline guard needed. */
  function _debouncedPersistMeta() {
    if (_cfApplyingRemote) return;
    if (typeof HubDebounce !== 'undefined') {
      HubDebounce.call('cf-meta', function () {
        if (_cfApplyingRemote) return;
        if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
          HubDB.saveCashFlowMeta(_cashFlowMeta).catch(function (_) {});
        }
      }, SAVE_DELAY);
    } else {
      if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
        HubDB.saveCashFlowMeta(_cashFlowMeta).catch(function (_) {});
      }
    }
  }

  function _debouncedPersist() {
    if (typeof HubDebounce !== 'undefined') {
      HubDebounce.call('cashflow', _persist, SAVE_DELAY);
    } else {
      _persist();
    }
  }


  // ============================================================
  //   CATEGORY NORMALIZER — nhận diện tên danh mục cũ (không xoá dữ liệu)
  //   Giao dịch nhập tay lưu theo MÃ (vd 'doodad'); giao dịch nhập từ Excel
  //   có thể lưu theo NHÃN (vd '🎮 Doodad', 'Nhà ở'). Hàm này đổi nhãn đã biết
  //   (tên hiện tại + tên cũ, không phân biệt emoji / dấu / hoa-thường) về đúng
  //   mã. Nhãn lạ được GIỮ NGUYÊN. Giá trị gốc được lưu ở tx.categoryLegacy.
  // ============================================================
  var _CATEGORY_LEGACY_ALIASES = {
    expense: { 'doodad': 'doodad', 'tiet kiem': 'tiet-kiem', 'chuyen vao tiet kiem': 'tiet-kiem' },
    income:  { 'tiet kiem': 'tiet-kiem', 'rut tu tiet kiem': 'tiet-kiem' }
  };

  function _catKey(str) {
    return String(str == null ? '' : str)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function _buildCategoryLookup(list, type) {
    var map = {};
    list.forEach(function (c) {
      map[c.id] = c.id;                       // mã hiện tại
      map[_catKey(c.id)] = c.id;
      map[_catKey(c.name)] = c.id;            // tên hiện tại
      map[_catKey(c.nameVI)] = c.id;
    });
    var extra = _CATEGORY_LEGACY_ALIASES[type] || {};
    Object.keys(extra).forEach(function (k) { map[k] = extra[k]; });   // tên cũ
    return map;
  }

  var _catLookupExpense = null, _catLookupIncome = null;

  /** @returns {number} số giao dịch được chuẩn hóa */
  function _normalizeCategories(txs) {
    if (!Array.isArray(txs)) return 0;
    if (!_catLookupExpense) _catLookupExpense = _buildCategoryLookup(EXPENSE_CATEGORIES, 'expense');
    if (!_catLookupIncome)  _catLookupIncome  = _buildCategoryLookup(INCOME_CATEGORIES, 'income');
    var changed = 0;
    txs.forEach(function (tx) {
      if (!tx || typeof tx.category !== 'string' || !tx.category) return;
      if (tx.type === 'transfer') return;
      var raw = tx.category;
      if (raw === 'thu-no' || raw === 'Thu nợ' || raw === 'cho-vay') return;  // thu hồi nợ / cho vay: giữ nguyên (logic riêng)
      var lookup = tx.type === 'income' ? _catLookupIncome : _catLookupExpense;
      var own = function (k) { return Object.prototype.hasOwnProperty.call(lookup, k) ? lookup[k] : undefined; };
      if (own(raw) === raw) return;                                // đã là mã hợp lệ
      var id = own(raw) || own(_catKey(raw));
      if (id && id !== raw) {
        if (tx.categoryLegacy === undefined) tx.categoryLegacy = raw;
        tx.category = id;
        changed++;
      }
    });
    return changed;
  }

  function _ensureDefault() {
    if (!_data) _data = _defaultData();
    if (!Array.isArray(_data.transactions)) _data.transactions = [];
    if (!Array.isArray(_data.balanceSnapshots)) _data.balanceSnapshots = [];
    if (!Array.isArray(_data.debts)) _data.debts = [];
    _glEnsure();   // mục tiêu tiết kiệm (khôi phục từ bản dự phòng nếu lớp lưu trữ bỏ qua trường lạ)
    if (typeof _data.startingBalance !== 'number') _data.startingBalance = 0;

    // 🔑 BACKWARD COMPATIBILITY: Default missing source to 'uncategorized'
    _data.transactions.forEach(function (tx) {
      if (tx.type === 'transfer') return;   // chuyển ví không có `source`
      if (!tx.source) tx.source = 'uncategorized';
    });

    // 🔑 Đưa nhãn danh mục cũ / từ Excel về đúng mã (không xoá gì, nhãn lạ giữ nguyên)
    _normalizeCategories(_data.transactions);

    // 🔑 Gộp cặp "hai chân" tiết kiệm kiểu cũ thành một lệnh chuyển ví (idempotent)
    _migrateSavingsLegs();
  }

  // ══════════════════════════════════════════════════════════════
  // DEBT UTILITIES
  // ══════════════════════════════════════════════════════════════

  /** Khoản chi "Cho vay": tiền rời ví nhưng vẫn là tài sản (khoản phải thu) → không tính là chi tiêu thật */
  function _isLoanOut(tx) {
    return !!tx && tx.type === 'expense' && tx.category === 'cho-vay';
  }

  // ══════════════════════════════════════════════════════════════
  // TRANSFER ENGINE — chuyển tiền giữa các ví của chính mình
  // ══════════════════════════════════════════════════════════════
  // Một giao dịch: { id, type: 'transfer', amount, from, to, year, month, day, desc,
  //                  category: 'chuyen-vi', goalId?, legacyLegs?, createdAt }
  // - KHÔNG phải thu nhập, KHÔNG phải chi phí → mọi tổng thu/chi chỉ đọc type income/expense
  //   nên không cần nhớ "loại trừ chuyển tiết kiệm" ở từng nơi nữa.
  // - Chỉ làm thay đổi số dư ví: ví `from` giảm, ví `to` tăng (xem _transferDelta).
  // - Không có trường `source` → các vòng lặp cộng theo `source` tự bỏ qua.
  var TRANSFER_CATEGORY = { id: 'chuyen-vi', name: '🔁 Transfer', nameVI: '🔁 Chuyển ví' };
  var TRANSFER_WALLETS  = ['bank', 'cash', 'savings'];
  var TRANSFER_BACKUP_KEY = 'hub_cf_premigration_savings_v1';
  var _migrationPending = false;
  var _migrationCount   = 0;

  function _isTransfer(tx) { return !!tx && tx.type === 'transfer'; }

  /** Giao dịch kiểu cũ (một "chân" của cặp chuyển tiết kiệm) */
  function _isLegacySavingsLeg(tx) {
    return !!tx && (tx.type === 'income' || tx.type === 'expense') &&
      (tx.category === 'tiet-kiem' || tx.category === 'Tiết kiệm' || tx.category === '🐷 Tiết kiệm');
  }

  function _walletIcon(w) {
    return w === 'bank' ? '🏦' : (w === 'cash' ? '💵' : (w === 'savings' ? '🐷' : '❓'));
  }
  function _walletLabel(w) {
    var key = w === 'bank' ? 'walletBank' : (w === 'cash' ? 'walletCash' : (w === 'savings' ? 'walletSavings' : 'walletUncategorized'));
    return _t(key);
  }
  function _transferRouteLabel(from, to) {
    return _walletIcon(from) + ' ' + _walletLabel(from) + ' → ' + _walletIcon(to) + ' ' + _walletLabel(to);
  }
  function _transferRouteText(tx) { return _transferRouteLabel(tx.from, tx.to); }
  /** Gỡ hậu tố tuyến ví " [Ví A → Ví B]" được gắn khi xuất Excel để tránh lặp khi nhập/xuất nhiều lần */
  function _stripTransferRouteSuffix(s) {
    return String(s || '').replace(/(?:\s*\[[^\[\]]{1,48}\s*→\s*[^\[\]]{1,48}\])+$/, '').trim();
  }

  /** Nhãn rõ nghĩa cho "chân" cũ (nhãn cũ của chân thu bị đọc ngược thành "Rút từ tiết kiệm") */
  function _legacyLegLabel(tx) {
    var pool = tx.source === 'savings';
    if (tx.type === 'expense') return _t(pool ? 'legWithdrawPool' : 'legDepositWallet');
    return _t(pool ? 'legDepositPool' : 'legWithdrawWallet');
  }

  /** Tổng thay đổi số dư của một ví do các lệnh chuyển ví */
  function _transferDelta(wallet) {
    var sum = 0;
    if (!_data || !_data.transactions) return 0;
    _data.transactions.forEach(function (tx) {
      if (!_isTransfer(tx)) return;
      var amt = Number(tx.amount) || 0;
      if (tx.to === wallet) sum += amt;
      if (tx.from === wallet) sum -= amt;
    });
    return sum;
  }

  function _getMonthTransfers(year, month) {
    if (!_data || !_data.transactions) return [];
    return _data.transactions.filter(function (tx) {
      return _isTransfer(tx) && tx.year === year && tx.month === month;
    });
  }

  /** Ghi một lệnh chuyển ví. o = { amount, from, to, iso | (y,m,d), desc, goalId } */
  function _createTransfer(o) {
    var p = String(o.iso || _todayISO()).split('-');
    var tx = {
      id: _uid(), type: 'transfer', amount: Math.round(Number(o.amount) || 0),
      year: +p[0], month: +p[1], day: +p[2], desc: o.desc || '',
      category: TRANSFER_CATEGORY.id, from: o.from, to: o.to, createdAt: Date.now()
    };
    if (o.goalId) tx.goalId = o.goalId;
    _data.transactions.push(tx);
    if (_isOfflineMode) { _isOfflineMode = false; }
    return tx;
  }

  /** Giữ mục tiêu tiết kiệm khớp khi sửa một lệnh chuyển ví gắn với mục tiêu */
  function _glSyncFromTransfer(tx) {
    if (!tx || !tx.goalId) return;
    var g = _glFind(tx.goalId); if (!g) return;
    var c = (g.contribs || []).find(function (x) { return Array.isArray(x.txIds) && x.txIds.indexOf(tx.id) !== -1; });
    if (!c) return;
    if (tx.from === 'savings' || tx.to === 'savings') {
      var deposit = tx.to === 'savings';
      var other = deposit ? tx.from : tx.to;
      c.amount = (deposit ? 1 : -1) * (Number(tx.amount) || 0);
      c.date = tx.year + '-' + String(tx.month).padStart(2, '0') + '-' + String(tx.day).padStart(2, '0');
      c.wallet = other === 'cash' ? 'cash' : 'bank';
    } else {
      // không còn liên quan tới quỹ tiết kiệm → tách khỏi mục tiêu
      g.contribs.splice(g.contribs.indexOf(c), 1);
      delete tx.goalId;
    }
    _glRecheckStatus(g);
    _glBackup();
  }

  /** Xóa lệnh chuyển ví gắn mục tiêu → gỡ luôn khoản nạp/rút tương ứng của mục tiêu */
  function _glUnlinkTransfer(tx) {
    if (!tx || !tx.goalId) return;
    var g = _glFind(tx.goalId); if (!g) return;
    var i = (g.contribs || []).findIndex(function (x) { return Array.isArray(x.txIds) && x.txIds.indexOf(tx.id) !== -1; });
    if (i === -1) return;
    g.contribs.splice(i, 1);
    _glRecheckStatus(g);
    _glBackup();
  }

  /**
   * MIGRATION: ghép cặp "hai chân" cũ thành một lệnh chuyển ví.
   * Cặp hợp lệ: cùng số tiền + cùng ngày, một chân thuộc quỹ tiết kiệm (source 'savings'),
   * một chân thuộc ví khác, hai chân đối lập thu/chi, cả hai category tiết kiệm,
   * và (nếu có) cùng mục tiêu. Số dư từng ví trước/sau khi ghép KHÔNG đổi.
   * Chân không ghép được giữ nguyên (vẫn chạy theo quy tắc loại trừ cũ). Chạy lại nhiều lần vẫn an toàn.
   * @returns {number} số cặp đã gộp
   */
  function _migrateSavingsLegs() {
    if (!_data || !Array.isArray(_data.transactions)) return 0;
    var legs = [];
    _data.transactions.forEach(function (tx) {
      if (!_isLegacySavingsLeg(tx)) return;
      if (!tx.id) tx.id = _uid();
      legs.push(tx);
    });
    if (!legs.length) return 0;

    var used = {}, idMap = {}, created = [], legacyPairs = [];

    // Pass 1: ghép cặp "id" + "id~2" xuất từ Excel (bao gồm mọi cặp ví: bank ↔ cash, bank ↔ savings, ...)
    var byId = {};
    legs.forEach(function (tx) { if (!byId[tx.id]) byId[tx.id] = tx; });
    legs.forEach(function (leg2) {
      if (!leg2.id || leg2.id.slice(-2) !== '~2' || used[leg2.id]) return;
      var baseId = leg2.id.slice(0, -2);
      var baseTx = byId[baseId];
      if (!baseTx || used[baseTx.id]) return;
      if (baseTx.type === leg2.type) return;
      if (!(Number(baseTx.amount) > 0) || Number(baseTx.amount) !== Number(leg2.amount)) return;
      if (baseTx.year !== leg2.year || baseTx.month !== leg2.month || baseTx.day !== leg2.day) return;
      if (baseTx.goalId && leg2.goalId && baseTx.goalId !== leg2.goalId) return;

      used[baseTx.id] = true; used[leg2.id] = true;
      var expLeg = baseTx.type === 'expense' ? baseTx : leg2;
      var incLeg = baseTx.type === 'income' ? baseTx : leg2;
      var created0 = Math.min(expLeg.createdAt || Infinity, incLeg.createdAt || Infinity);
      var t = {
        id: baseId, type: 'transfer', amount: Number(expLeg.amount) || 0,
        year: expLeg.year, month: expLeg.month, day: expLeg.day,
        desc: _stripTransferRouteSuffix(expLeg.desc || incLeg.desc || ''),
        category: TRANSFER_CATEGORY.id,
        from: expLeg.source || 'uncategorized',
        to:   incLeg.source || 'uncategorized',
        createdAt: isFinite(created0) ? created0 : Date.now()
      };
      var gid = expLeg.goalId || incLeg.goalId;
      if (gid) t.goalId = gid;
      idMap[expLeg.id] = t.id; idMap[incLeg.id] = t.id;
      created.push(t);
    });

    // Pass 2: ghép cặp legacy (1 chân 'savings' + 1 chân ví khác) cho các chân còn lại
    var wallets = [], pools = [];
    legs.forEach(function (tx) {
      if (used[tx.id]) return;
      (tx.source === 'savings' ? pools : wallets).push(tx);
    });
    if (wallets.length && pools.length) {
      function key(tx) { return (Number(tx.amount) || 0) + '|' + tx.year + '|' + tx.month + '|' + tx.day; }
      var poolsByKey = {};
      pools.forEach(function (p) { (poolsByKey[key(p)] = poolsByKey[key(p)] || []).push(p); });

      wallets.slice().sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); }).forEach(function (w) {
        if (!(Number(w.amount) > 0)) return;
        var cands = (poolsByKey[key(w)] || []).filter(function (p) {
          if (used[p.id]) return false;
          if (p.type === w.type) return false;
          if (w.goalId && p.goalId && w.goalId !== p.goalId) return false;
          return true;
        });
        if (!cands.length) return;
        cands.sort(function (a, b) {
          var ga = (w.goalId && a.goalId === w.goalId) ? 0 : 1, gb = (w.goalId && b.goalId === w.goalId) ? 0 : 1;
          if (ga !== gb) return ga - gb;
          return Math.abs((a.createdAt || 0) - (w.createdAt || 0)) - Math.abs((b.createdAt || 0) - (w.createdAt || 0));
        });
        var p = cands[0];
        used[w.id] = true; used[p.id] = true;
        legacyPairs.push({ w: w, p: p });
      });
    }
    if (!created.length && !legacyPairs.length) return 0;

    // Bản sao dự phòng trên máy (chỉ các chân bị gộp) — để khôi phục nếu cần
    if (legacyPairs.length) {
      try {
        var prev = JSON.parse(localStorage.getItem(TRANSFER_BACKUP_KEY) || '[]');
        if (!Array.isArray(prev)) prev = [];
        legacyPairs.forEach(function (pr) { prev.push(pr.w, pr.p); });
        localStorage.setItem(TRANSFER_BACKUP_KEY, JSON.stringify(prev));
      } catch (_) {}

      legacyPairs.forEach(function (pr) {
        var w = pr.w, p = pr.p, deposit = w.type === 'expense';
        var created0 = Math.min(w.createdAt || Infinity, p.createdAt || Infinity);
        var t = {
          id: _uid(), type: 'transfer', amount: Number(w.amount) || 0,
          year: w.year, month: w.month, day: w.day,
          desc: _stripTransferRouteSuffix(w.desc || p.desc || ''),
          category: TRANSFER_CATEGORY.id,
          from: deposit ? (w.source || 'uncategorized') : 'savings',
          to:   deposit ? 'savings' : (w.source || 'uncategorized'),
          createdAt: isFinite(created0) ? created0 : Date.now(),
          legacyLegs: [Object.assign({}, w), Object.assign({}, p)]
        };
        var gid = w.goalId || p.goalId;
        if (gid) t.goalId = gid;
        idMap[w.id] = t.id; idMap[p.id] = t.id;
        created.push(t);
      });
    }

    _data.transactions = _data.transactions.filter(function (tx) { return !idMap[tx.id]; }).concat(created);

    // mục tiêu tiết kiệm: thay id hai chân bằng id lệnh chuyển ví
    _glEnsure().forEach(function (g) {
      (g.contribs || []).forEach(function (c) {
        if (!Array.isArray(c.txIds) || !c.txIds.length) return;
        var seen = {}, next = [];
        c.txIds.forEach(function (id) {
          var nid = idMap[id] || id;
          if (!seen[nid]) { seen[nid] = true; next.push(nid); }
        });
        c.txIds = next;
      });
    });

    _migrationPending = true;
    _migrationCount += created.length;
    try { console.log('[CashFlow] Merged ' + created.length + ' savings leg pairs into transfers.'); } catch (_) {}
    return created.length;
  }

  /** Tính tiền lãi: type 'pct' (% trên gốc) hoặc 'fixed' (số tiền cố định) */
  function _calcInterest(principal, type, value) {
    var v = Number(value) || 0;
    if (v <= 0) return 0;
    if (type === 'pct') return Math.round((Number(principal) || 0) * v / 100);
    return Math.round(v);
  }

  function _generateDebtId() {
    return 'debt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function _formatDateISOtoVN(isoDate) {
    if (!isoDate) return '—';
    var parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return String(parts[2]).padStart(2, '0') + '/' + String(parts[1]).padStart(2, '0') + '/' + parts[0];
  }

  function _getDebtStatus(debt) {
    if (debt.status === 'paid') return 'paid';
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var expected = new Date(debt.expectedReturnDate + 'T00:00:00');
    if (expected < today) return 'overdue';
    return 'pending';
  }

  function _getStatusClass(status) {
    return 'hub-cf-debt-status--' + status;
  }

  function _getStatusLabel(status) {
    var map = { pending: 'statusPending', paid: 'statusPaid', overdue: 'statusOverdue' };
    return _pd_t(map[status] || 'statusPending');
  }

  function _ensureDebtData() {
    if (!_data) _data = _defaultData();
    if (!Array.isArray(_data.debts)) _data.debts = [];
  }

  // ============================================================
  //   UTILITY: generate unique ID
  // ============================================================

  function _uid() {
    return 'cf_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  // ============================================================
  //   UTILITY: safe DOM helpers
  // ============================================================

  function _qs(sel) {
    if (!_container) return null;
    return _container.querySelector(sel);
  }

  /** Query selector all shortcut */
  function _qsAll(sel) {
    if (!_container) return [];
    return Array.from(_container.querySelectorAll(sel));
  }

  function _setText(sel, text) {
    const el = _qs(sel);
    if (el) el.textContent = text;
  }

  function _setHtml(sel, html) {
    const el = _qs(sel);
    if (el) el.innerHTML = html;
  }

  /** Shortcut: set text by bare ID (auto-prefixes '#') */
  function _setTextById(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  /** Shortcut: set innerHTML by bare ID (auto-prefixes '#') */
  function _setHtmlById(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  /* ──────────────────────────────────────────────
     _enableKeyboardNavigation(formSelector)
     - Keyboard jumping (Enter, Arrows)
     - Shift+S Quick Save
     - Bulletproof Vietnamese IME Guard
     ────────────────────────────────────────────── */
  function _enableKeyboardNavigation(formSelector) {
    var form = _qs(formSelector);
    if (!form) return;

    // Feature: Shift + S to Quick Save
    if (!form.dataset.shortcutBound) {
      form.dataset.shortcutBound = "true";
      form.addEventListener('keydown', function(e) {
        if (e.shiftKey && e.key.toLowerCase() === 's') {
          e.preventDefault();
          var saveBtn = form.querySelector('button.widget-btn-green, button#btn-save-tx, button[type="submit"]');
          if (saveBtn) saveBtn.click();
        }
      });
    }

    var focusable = Array.from(form.querySelectorAll('input, select, button.widget-btn-green, button#btn-save-tx'));
    if (focusable.length === 0) return;

    focusable.forEach(function(el, index) {
      if (el.dataset.kbnavBound) return;
      el.dataset.kbnavBound = "true";

      el.addEventListener('keydown', function(e) {
        var isSelect = el.tagName.toLowerCase() === 'select';
        var isDate = el.type === 'date';
        var isNumberType = el.type === 'number';

        // 1. BRUTE FORCE: Stop native number stepping BEFORE IME checks
        if (isNumberType && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          e.preventDefault();
          // Fallback for strict IMEs that bypass preventDefault
          el.blur();
          el.focus();
        }

        // 2. VIETNAMESE IME GUARD (Input Method Editor)
        // If the user is currently composing a Vietnamese word (e.g. typing 'a' then 's' for 'á'),
        // or the browser reports keyCode 229 (Processing), DO NOT jump focus. Let them finish typing.
        if (e.isComposing || e.keyCode === 229) {
          return;
        }

        // 3. ENTER KEY: Jump next or submit
        if (e.key === 'Enter') {
          e.preventDefault();
          if (el.tagName.toLowerCase() === 'button') {
            el.click();
          } else {
            var _live = focusable.filter(function (x) { return x.offsetParent !== null && !x.disabled; });
            var _li = _live.indexOf(el);
            if (_li > -1 && _li < _live.length - 1) _live[_li + 1].focus();
          }
        }

        // 4. ARROW DOWN: Jump next
        if (e.key === 'ArrowDown' && !isSelect && !isDate) {
          e.preventDefault();
          var _liveD = focusable.filter(function (x) { return x.offsetParent !== null && !x.disabled; });
          var _liD = _liveD.indexOf(el);
          if (_liD > -1 && _liD < _liveD.length - 1) _liveD[_liD + 1].focus();
        }

        // 5. ARROW UP: Jump previous
        if (e.key === 'ArrowUp' && !isSelect && !isDate) {
          e.preventDefault();
          var _liveU = focusable.filter(function (x) { return x.offsetParent !== null && !x.disabled; });
          var _liU = _liveU.indexOf(el);
          if (_liU > 0) _liveU[_liU - 1].focus();
        }
      });
    });
  }

  // ============================================================
  //   FORMATTING
  // ============================================================

  function _formatVND(amount) {
    const n = Number(amount) || 0;
    const abs = Math.abs(n);
    let formatted;
    if (abs >= 1e9) {
      formatted = (abs / 1e9).toFixed(1) + ' B';
    } else if (abs >= 1e6) {
      formatted = (abs / 1e6).toFixed(1) + ' M';
    } else {
      formatted = abs.toLocaleString('vi-VN');
    }
    return n < 0 ? '-' + formatted + ' ₫' : formatted + ' ₫';
  }

  /** Full exact formatting for summary cards — no 'M'/'B' abbreviation */
  function _formatVNFull(amount) {
    var n = Number(amount) || 0;
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    return sign + Math.round(abs).toLocaleString('vi-VN') + ' ₫';
  }

  /** Savings-specific formatting — same as _formatVNFull but re-used
   *  atomically in the edit-btn toast so changes are clearly separate
   *  from the net-worth flow. */
  function _formatVNSavings(amount) {
    return _formatVNFull(amount);
  }

  /**
   * Show a temporary toast anchored at bottom-center.
   * @param {string} msg - The message to display
   */
  function _showToast(msg) {
    var existing = document.querySelector('.hub-cf-toast');
    if (existing) existing.remove();

    var toast = document.createElement('div');
    toast.className = 'hub-cf-toast';
    toast.textContent = msg;
    document.body.appendChild(toast);

    // Trigger animation
    requestAnimationFrame(function () {
      toast.classList.add('hub-cf-toast--visible');
    });

    // Auto-dismiss after 2.5s
    setTimeout(function () {
      toast.classList.remove('hub-cf-toast--visible');
      setTimeout(function () {
        if (toast.parentNode) toast.remove();
      }, 400);
    }, 2500);
  }

  function _formatDate(day, month, year) {
    return String(day).padStart(2, '0') + '/' + String(month).padStart(2, '0') + '/' + (year || '');
  }

  function _todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function _currentYearMonth() {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }

  // ============================================================
  //   COMPUTATION ENGINES
  // ============================================================

  /** Get transactions for a specific month */
  function _getMonthTransactions(year, month) {
    // Chỉ thu/chi. Lệnh chuyển ví KHÔNG nằm ở đây → mọi tổng thu/chi tự đúng.
    if (!_data || !_data.transactions) return [];
    return _data.transactions.filter(function (tx) {
      return tx.type !== 'transfer' && tx.year === year && tx.month === month;
    });
  }

  /** Dành riêng cho Sổ giao dịch: thu + chi + chuyển ví */
  function _getMonthLedgerTransactions(year, month) {
    if (!_data || !_data.transactions) return [];
    return _data.transactions.filter(function (tx) {
      return tx.year === year && tx.month === month;
    });
  }

  /** ═══════════════════════════════════════════════════════════════
   * DATA PIPELINE: Filter & Sort Transactions
   * Centralized function that applies _txTableState to a fresh copy
   * of the current month's transactions. Pure — no mutation of _data.
   * ═══════════════════════════════════════════════════════════════ */
  function _getFilteredAndSortedTransactions() {
    // 1. Get fresh copy of current month's transactions (no mutation)
    var txs = _getMonthLedgerTransactions(_currentMonth.year, _currentMonth.month).slice();

    // 2. Apply Date Filter
    var from = _txTableState.date.from;
    var to = _txTableState.date.to;
    if (from !== null) {
      txs = txs.filter(function (tx) { return (tx.day || 0) >= from; });
    }
    if (to !== null) {
      txs = txs.filter(function (tx) { return (tx.day || 0) <= to; });
    }

    // 3. Apply Description Filter (case-insensitive keyword search)
    var keyword = _txTableState.description.keyword;
    if (keyword && keyword.trim()) {
      var kw = keyword.trim().toLowerCase();
      txs = txs.filter(function (tx) {
        return (tx.desc || '').toLowerCase().indexOf(kw) !== -1;
      });
    }

    // 4. Apply Category Filter (multi-select)
    var selectedCats = _txTableState.category.selected;
    if (selectedCats && selectedCats.length > 0) {
      txs = txs.filter(function (tx) {
        return selectedCats.indexOf(tx.category) !== -1;
      });
    }

    // 5. Apply Amount Filter
    var minAmt = _txTableState.amount.min;
    var maxAmt = _txTableState.amount.max;
    if (minAmt !== null) {
      txs = txs.filter(function (tx) { return (tx.amount || 0) >= minAmt; });
    }
    if (maxAmt !== null) {
      txs = txs.filter(function (tx) { return (tx.amount || 0) <= maxAmt; });
    }

    // 6. Apply Sort (priority: amount sort > date sort)
    var amtSort = _txTableState.amount.sort;
    if (amtSort === 'asc' || amtSort === 'desc') {
      txs.sort(function (a, b) {
        var amtA = a.amount || 0;
        var amtB = b.amount || 0;
        return amtSort === 'asc' ? amtA - amtB : amtB - amtA;
      });
    } else {
      // Fallback to date sort
      var dateSort = _txTableState.date.sort;
      txs.sort(function (a, b) {
        var dayA = a.day || 0;
        var dayB = b.day || 0;
        return dateSort === 'asc' ? dayA - dayB : dayB - dayA;
      });
    }

    return txs;
  }

  /** Sum income for a month */
  function _getMonthlyIncome(year, month) {
    const txs = _getMonthTransactions(year, month);
    return txs.filter(function (tx) { return tx.type === 'income'; })
      .reduce(function (sum, tx) { return sum + (tx.amount || 0); }, 0);
  }

  /** Sum expense for a month */
  function _getMonthlyExpense(year, month) {
    const txs = _getMonthTransactions(year, month);
    return txs.filter(function (tx) { return tx.type === 'expense' && !_isLoanOut(tx); }).reduce(function (sum, tx) { return sum + (tx.amount || 0); }, 0);
  }

  /** Get ALL transactions sorted by date descending */
  function _getAllTransactionsSorted() {
    if (!_data || !_data.transactions) return [];
    return _data.transactions.filter(function (tx) { return tx.type !== 'transfer'; }).sort(function (a, b) {
      if (a.year !== b.year) return b.year - a.year;
      if (a.month !== b.month) return b.month - a.month;
      return (b.day || 0) - (a.day || 0);
    });
  }

  /** Get recent transactions (current month first, then historical, capped at 50) */
  function _getRecentTransactions() {
    const all = _getAllTransactionsSorted();
    return all.slice(0, 50);
  }

  /** Get category breakdown for a month */
  function _getCategoryBreakdown(year, month, type) {
    const txs = _getMonthTransactions(year, month).filter(function (tx) {
      return tx.type === type;
    });

    const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const map = {};
    categories.forEach(function (cat) { map[cat.id] = 0; });
    txs.forEach(function (tx) {
      if (map[tx.category] !== undefined) {
        map[tx.category] += (tx.amount || 0);
      }
    });
    return map;
  }

  /** Calculate net worth */
  function _calcNetWorth() {
    // Starting balance + all income ever - all expenses ever
    let totalIncome = 0;
    let totalExpense = 0;
    if (_data && _data.transactions) {
      _data.transactions.forEach(function (tx) {
        if (tx.type === 'transfer') return;
        if (tx.type === 'income') totalIncome += (tx.amount || 0);
        else totalExpense += (tx.amount || 0);
      });
    }
    return (_data.startingBalance || 0) + totalIncome - totalExpense;
  }

  /** Get income categories sorted by amount desc */
  function _getIncomeCategoriesSorted(catMap) {
    if (!catMap) return [];
    const entries = Object.entries(catMap).filter(function (e) { return e[1] > 0; });
    entries.sort(function (a, b) { return b[1] - a[1]; });
    return entries;
  }

  /** Get expense categories sorted by amount desc */
  function _getExpenseCategoriesSorted(catMap) {
    if (!catMap) return [];
    const entries = Object.entries(catMap).filter(function (e) { return e[1] > 0; });
    entries.sort(function (a, b) { return b[1] - a[1]; });
    return entries;
  }

  // ── Tên hiển thị cho danh mục hệ thống / không có trong danh sách ──
var _SYSTEM_CATEGORY_NAMES = {
    'cho-vay': { en: '💸 Loan Given',      vi: '💸 Cho vay' },
    'thu-no':  { en: '🤝 Debt Collection', vi: '🤝 Thu nợ' },
    'Thu nợ':  { en: '🤝 Debt Collection', vi: '🤝 Thu nợ' },
    'unknown': { en: '🏷️ Uncategorized',   vi: '🏷️ Chưa phân loại' }
  };
  var _CATEGORY_ICON_HINTS = [
    [/y te|suc khoe|thuoc|benh|kham/, '🩺'], [/du lich|chuyen di|ve may bay/, '✈️'], [/hoc|sach|khoa/, '📚'],
    [/qua|sinh nhat|cuoi/, '🎁'], [/xang|grab|taxi|xe/, '🛵'], [/dien|nuoc|internet|wifi/, '💡'],
    [/cafe|ca phe|an |uong/, '🍜'], [/lai|co tuc|dau tu|chung khoan|crypto/, '📈'], [/luong|thuong/, '💰']
  ];

  function _friendlyCategoryName(catId) {
    var lang = _getCFLang();
    if (catId === undefined || catId === null || catId === '') {
      return _SYSTEM_CATEGORY_NAMES['unknown'][lang] || _SYSTEM_CATEGORY_NAMES['unknown'].vi;
    }
    var raw = String(catId);
    if (Object.prototype.hasOwnProperty.call(_SYSTEM_CATEGORY_NAMES, raw)) {
      return _SYSTEM_CATEGORY_NAMES[raw][lang] || _SYSTEM_CATEGORY_NAMES[raw].vi;
    }
    if (/^\p{Extended_Pictographic}/u.test(raw)) return raw;
    var text = raw;
    if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(raw)) {
      text = raw.replace(/-/g, ' ');
      text = text.charAt(0).toUpperCase() + text.slice(1);
    }
    var key = _catKey(text) + ' ', icon = '🏷️';
    for (var i = 0; i < _CATEGORY_ICON_HINTS.length; i++) {
      if (_CATEGORY_ICON_HINTS[i][0].test(key)) { icon = _CATEGORY_ICON_HINTS[i][1]; break; }
    }
    return icon + ' ' + text;
  }

  function _lookupCategory(catId, type) {
    if (catId === TRANSFER_CATEGORY.id) return TRANSFER_CATEGORY;
    const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    var found = list.find(function (c) { return c.id === catId; });
    if (found) return found;
    var friendly = _friendlyCategoryName(catId);
    return { id: catId, name: friendly, nameVI: friendly };
  }

  function _categoryDisplayName(catId, type) {
    var cat = _lookupCategory(catId, type);
    var lang = _getCFLang();
    var displayName = (lang === 'en' ? cat.name : cat.nameVI) || cat.name || catId;
    if (CATEGORY_ICONS[displayName]) {
      return CATEGORY_ICONS[displayName];
    }
    return displayName;
  }

  /** Calculate running cash balance (all-time) */
  function _calcCashBalance() {
    if (!_data || !_data.transactions) return 0;
    let cashIncome = 0;
    let cashExpense = 0;
    _data.transactions.forEach(function (tx) {
      if (tx.source !== 'cash') return;
      if (tx.type === 'income') cashIncome += (tx.amount || 0);
      else cashExpense += (tx.amount || 0);
    });
    // Add initial balance offset from meta (synced via Firestore)
    var initCash = _cashFlowMeta.initCash || 0;
    return cashIncome - cashExpense + initCash + _transferDelta('cash');
  }

  /** Calculate running bank balance (all-time) */
  function _calcBankBalance() {
    if (!_data || !_data.transactions) return 0;
    let bankIncome = 0;
    let bankExpense = 0;
    _data.transactions.forEach(function (tx) {
      if (tx.source !== 'bank') return;
      if (tx.type === 'income') bankIncome += (tx.amount || 0);
      else bankExpense += (tx.amount || 0);
    });
    // Add initial balance offset from meta (synced via Firestore)
    var initBank = _cashFlowMeta.initBank || 0;
    return bankIncome - bankExpense + initBank + _transferDelta('bank');
  }

  /** Calculate running uncategorized balance (all-time) — NEW */
  function _calcUncategorizedBalance() {
    if (!_data || !_data.transactions) return 0;
    let uncategorizedIncome = 0;
    let uncategorizedExpense = 0;
    _data.transactions.forEach(function (tx) {
      if (tx.source !== 'uncategorized') return;
      if (tx.type === 'income') uncategorizedIncome += (tx.amount || 0);
      else uncategorizedExpense += (tx.amount || 0);
    });
    return uncategorizedIncome - uncategorizedExpense + _transferDelta('uncategorized');
  }

  /** Calculate running savings balance (all-time) from transactions */
  function _calcSavingsBalance() {
    if (!_data || !_data.transactions) return 0;
    let savingsIncome = 0;
    let savingsExpense = 0;
    _data.transactions.forEach(function (tx) {
      if (tx.source !== 'savings') return;
      if (tx.type === 'income') savingsIncome += (tx.amount || 0);
      else savingsExpense += (tx.amount || 0);
    });
    // Add initial balance offset from meta (synced via Firestore)
    var initSavings = _cashFlowMeta.savingsBalance || 0;
    return savingsIncome - savingsExpense + initSavings + _transferDelta('savings');
  }

  /** Calculate monthly cash flow for chart */
  function _getMonthlyCashFlow(year, month) {
    if (!_data || !_data.transactions) return { cashIncome: 0, cashExpense: 0, bankIncome: 0, bankExpense: 0, uncategorizedIncome: 0, uncategorizedExpense: 0, savingsIncome: 0, savingsExpense: 0 };
    const txs = _getMonthTransactions(year, month);
    let cashIncome = 0, cashExpense = 0, bankIncome = 0, bankExpense = 0, uncategorizedIncome = 0, uncategorizedExpense = 0, savingsIncome = 0, savingsExpense = 0;
    txs.forEach(function (tx) {
      if (tx.type === 'income') {
        if (tx.source === 'cash') cashIncome += tx.amount;
        else if (tx.source === 'bank') bankIncome += tx.amount;
        else if (tx.source === 'uncategorized') uncategorizedIncome += tx.amount;
        else if (tx.source === 'savings') savingsIncome += tx.amount;
      } else {
        if (tx.source === 'cash') cashExpense += tx.amount;
        else if (tx.source === 'bank') bankExpense += tx.amount;
        else if (tx.source === 'uncategorized') uncategorizedExpense += tx.amount;
        else if (tx.source === 'savings') savingsExpense += tx.amount;
      }
    });
    return { cashIncome, cashExpense, bankIncome, bankExpense, uncategorizedIncome, uncategorizedExpense, savingsIncome, savingsExpense };
  }

  // ============================================================
//   AI STATE RESTORATION (called from render after HTML injection)
// ============================================================

function _restoreAIState() {
  const providerSelect = _qs('#cf-ai-provider');
  if (providerSelect) providerSelect.value = _aiState.provider;
  _syncAIModelPicker();

  _renderChatHistory();
  _renderSpendingPlan();     // cũng cập nhật Insight banner
  _switchAITab(_aiState.tab);
  _updateAIStatus();

  // Yêu cầu vẫn đang chạy ngầm (người dùng vừa chuyển tab rồi quay lại)
  if (_aiState.isLoading && _aiState.abortController) {
    _showAILoading('Đang phân tích… (tiếp tục ở nền)');
    _setAIBusy(true);
  } else {
    _setAIBusy(false);
  }
}

  // ============================================================
  //   MODULE API — Standard Hub.OS interface
  // ============================================================

  const module = {
    id: 'cashflow',
    name: 'CashFlow',
    icon: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="2" y="4" width="16" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/>
      <path d="M7 11l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,

    /* ──────────────────────────────────────────────
       render(container) — Build the CashFlow UI
       ────────────────────────────────────────────── */
    render: async function (container) {
      _container = container;

      // Load data (once per session)
      await _loadData();

      // Init current month
      if (!_currentMonth) _currentMonth = _currentYearMonth();

      // ══════════════════════════════════════════
      // INJECT EDIT BUTTON CSS (Theme-synced)
      // ══════════════════════════════════════════
      if (!document.getElementById('hub-cf-edit-styles')) {
        var styleEl = document.createElement('style');
        styleEl.id = 'hub-cf-edit-styles';
        styleEl.textContent = `/* ============================================================
   EDIT BUTTONS — Theme-synced inline SVG styling
   ============================================================ */

.hub-cf-edit-btn,
.hub-cf-debt-edit-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm, 6px);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: color 180ms cubic-bezier(0.25, 0.46, 0.45, 0.94),
              background 180ms cubic-bezier(0.25, 0.46, 0.45, 0.94),
              transform 120ms ease-out;
  opacity: 0.75;
}

.hub-cf-edit-btn:hover,
.hub-cf-debt-edit-btn:hover {
  opacity: 1;
  color: var(--primary);
  background: color-mix(in srgb, var(--primary) 12%, transparent);
  transform: scale(1.05);
}

.hub-cf-edit-btn:focus-visible,
.hub-cf-debt-edit-btn:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  opacity: 1;
}

.hub-cf-edit-btn:active,
.hub-cf-debt-edit-btn:active {
  transform: scale(0.96);
}

.hub-cf-edit-btn svg,
.hub-cf-debt-edit-btn svg {
  display: block;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: none;
  stroke: currentColor;
}

/* Actions container for flex layout with gap */
.hub-cf-tx-actions,
.hub-cf-debt-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  align-items: center;
}

/* ============================================================
   DASHBOARD SUMMARY CONTAINER — Sync with glass-card panels
   ============================================================ */

.hub-cf-dashboard {
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* ============================================================
   6-COLUMN GRID LAYOUT — Balanced Symmetrical Cards
   ============================================================ */

.cashflow-summary-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 16px;
  margin-bottom: 16px;
  align-items: start;
  width: 100%;
  box-sizing: border-box;
}

/* Force Pocket Debt to span full width */
.cashflow-summary-grid .hub-cf-debt-summary-card--fullwidth {
  grid-column: 1 / -1;
}

/* 6-Column Spanning Rules (Desktop) */

/* Row 1: Net Worth (1), Savings (2), Bank (3) — each 1/3 width */
.cashflow-summary-grid .hub-cf-card:nth-child(1),  /* Net Worth */
.cashflow-summary-grid .hub-cf-card:nth-child(2),  /* Savings */
.cashflow-summary-grid .hub-cf-card:nth-child(3) { /* Bank Account */
  grid-column: span 2;
}

/* Row 2: Cash (4), Uncategorized (5) — each 1/2 width */
.cashflow-summary-grid .hub-cf-card:nth-child(4),  /* Cash Wallet */
.cashflow-summary-grid .hub-cf-card:nth-child(5) { /* Uncategorized */
  grid-column: span 3;
}

/* Row 3: Income (6), Expense (7) — each 1/2 width, side by side */
.cashflow-summary-grid .hub-cf-card:nth-child(6),  /* Income */
.cashflow-summary-grid .hub-cf-card:nth-child(7) { /* Expense */
  grid-column: span 3;
}

/* Mobile Responsiveness: Stack all cards vertically */
@media (max-width: 768px) {
  .cashflow-summary-grid {
    grid-template-columns: 1fr;
  }
  .cashflow-summary-grid .hub-cf-card,
  .cashflow-summary-grid .hub-cf-debt-summary-card--fullwidth {
    grid-column: span 6 !important;
  }
}

/* 3-WAY SOURCE CARDS & WARNING STATE */

/* Prevent text overflow in all cards */
.hub-cf-card {
  word-wrap: break-word;
  overflow-wrap: break-word;
  white-space: normal;
  min-width: 0; /* Critical: allows grid items to shrink below content size */
}

.hub-cf-card-value {
  word-break: break-word;
  overflow-wrap: anywhere;
}

.hub-cf-card-label,
.hub-cf-card-sub {
  word-wrap: break-word;
  overflow-wrap: break-word;
}

/* Source cards (Bank, Cash, Uncategorized) */
.hub-cf-card--source {
  position: relative;
  border-left: 3px solid var(--primary);
}

.hub-cf-card--bank { border-left-color: var(--info, #00bcd4); }
.hub-cf-card--cash { border-left-color: var(--success, #00e676); }
.hub-cf-card--uncategorized { border-left-color: var(--accent-secondary, #ffb300); }

/* Warning state: Uncategorized balance > 0 */
.hub-cf-card--uncategorized.hub-cf-card--has-uncategorized {
  border-left-color: var(--accent-secondary, #ffb300);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent-secondary) 40%, transparent);
}

.hub-cf-card--uncategorized.hub-cf-card--has-uncategorized .hub-cf-card-value--uncategorized {
  color: var(--accent-secondary, #ffb300);
  text-shadow: 0 0 8px color-mix(in srgb, var(--accent-secondary) 60%, transparent);
}

/* ============================================================
   EDIT BUTTONS FOR SUMMARY CARDS — Fixed positioning
   ============================================================ */

/* Parent card must be relative for absolute positioning of edit btn */
.hub-cf-card {
  position: relative;
}

/* Edit button inside summary cards */
.hub-cf-card-edit-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm, 6px);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: color 180ms cubic-bezier(0.25, 0.46, 0.45, 0.94),
              background 180ms cubic-bezier(0.25, 0.46, 0.45, 0.94),
              transform 120ms ease-out;
  opacity: 0.7;
  font-size: 12px;
  line-height: 1;
}

.hub-cf-card-edit-btn:hover {
  opacity: 1;
  color: var(--primary);
  background: color-mix(in srgb, var(--primary) 12%, transparent);
  transform: scale(1.05);
}

.hub-cf-card-edit-btn:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  opacity: 1;
}

.hub-cf-card-edit-btn:active {
  transform: scale(0.96);
}

.hub-cf-card-edit-btn svg {
  display: block;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: none;
  stroke: currentColor;
}

/* Value row layout for cards with edit button */
.hub-cf-card-value-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.hub-cf-card-icon {
  font-size: 1.1rem;
  opacity: 0.8;
}

.hub-cf-card-value--networth { color: var(--primary); }
.hub-cf-card-value--savings { color: var(--success, #00e676); }
.hub-cf-card-value--bank { color: var(--info, #00bcd4); }
.hub-cf-card-value--cash { color: var(--success, #00e676); }
.hub-cf-card-value--uncategorized { color: var(--text-muted); transition: color 0.3s ease; }
.hub-cf-card-value--income { color: var(--success, #00e676); }
.hub-cf-card-value--expense { color: var(--danger, #ff5252); }
.hub-cf-card-value--debt { color: var(--warning, #ffb300); }

/* Source badge in transaction table */
.hub-cf-source-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  font-size: 0.7rem;
  margin-left: 6px;
  flex-shrink: 0;
}

.hub-cf-source-badge--bank {
  background: color-mix(in srgb, var(--info, #00bcd4) 20%, transparent);
  color: var(--info, #00bcd4);
  border: 1px solid color-mix(in srgb, var(--info, #00bcd4) 40%, transparent);
}

.hub-cf-source-badge--cash {
  background: color-mix(in srgb, var(--success, #00e676) 20%, transparent);
  color: var(--success, #00e676);
  border: 1px solid color-mix(in srgb, var(--success, #00e676) 40%, transparent);
}

.hub-cf-source-badge--uncategorized {
  background: color-mix(in srgb, var(--accent-secondary, #ffb300) 20%, transparent);
  color: var(--accent-secondary, #ffb300);
  border: 1px solid color-mix(in srgb, var(--accent-secondary, #ffb300) 40%, transparent);
}

.hub-cf-source-badge--savings {
  background: color-mix(in srgb, var(--success, #00e676) 20%, transparent);
  color: var(--success, #00e676);
  border: 1px solid color-mix(in srgb, var(--success, #00e676) 40%, transparent);
}

/* Category chip + badge inline */
.hub-cf-cat-chip {
  display: inline-block;
  padding: 2px 8px;
  border-radius: var(--radius-sm, 6px);
  font-size: 0.68rem;
  font-weight: 500;
  background: color-mix(in srgb, var(--primary) 15%, transparent);
  color: var(--primary);
  margin-right: 4px;
}

/* Smart Budget UI */
.hub-cf-cat-budget-btn {
  background: transparent; border: none; padding: 0 0 0 6px;
  cursor: pointer; opacity: 0.4; font-size: 0.8rem; transition: all 0.2s;
}
.hub-cf-cat-budget-btn:hover { opacity: 1; transform: scale(1.1); }
.hub-cf-bar-safe { background-color: var(--success, #00e676) !important; }
.hub-cf-bar-warning { background-color: var(--warning, #ffb300) !important; }
.hub-cf-bar-danger { background-color: var(--danger, #ff5252) !important; box-shadow: 0 0 6px color-mix(in srgb, var(--danger) 50%, transparent); }
.hub-cf-budget-over { animation: cfPulseDanger 1.5s infinite; color: var(--danger); font-weight: bold; }
@keyframes cfPulseDanger { 0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; } }

/* ============================================================
   FILTER POPOVER — Date column (extensible for other columns)
   ============================================================ */
.hub-cf-col-filterable {
  position: relative;
  user-select: none;
}

.hub-cf-filter-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-left: 4px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm, 6px);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: color 180ms, background 180ms, transform 120ms;
  opacity: 0.7;
  flex-shrink: 0;
}
.hub-cf-filter-btn:hover {
  opacity: 1;
  color: var(--primary);
  background: color-mix(in srgb, var(--primary) 12%, transparent);
  transform: scale(1.05);
}
.hub-cf-filter-btn:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  opacity: 1;
}

.hub-cf-filter-popover {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 1000;
  min-width: 220px;
  max-width: 280px;
  padding: 0;
  margin-top: 4px;
  border-radius: var(--radius-md, 10px);
  background: var(--bg-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
  box-shadow: 0 8px 32px rgba(0,0,0,0.25);
  overflow: hidden;
  animation: cfPopoverIn 150ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
@keyframes cfPopoverIn {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

.hub-cf-filter-popover-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
}
.hub-cf-filter-popover-title {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-primary);
}
.hub-cf-filter-popover-close {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 1.2rem;
  line-height: 1;
  border-radius: var(--radius-sm, 6px);
  transition: color 150ms, background 150ms;
}
.hub-cf-filter-popover-close:hover {
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
}

.hub-cf-filter-popover-body {
  padding: 12px;
}
.hub-cf-filter-row {
  margin-bottom: 10px;
}
.hub-cf-filter-row:last-child { margin-bottom: 0; }
.hub-cf-filter-row label {
  display: block;
  font-size: 0.7rem;
  font-weight: 500;
  color: var(--text-muted);
  margin-bottom: 4px;
}
.hub-cf-filter-input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
  border-radius: var(--radius-sm, 6px);
  background: color-mix(in srgb, var(--bg-card) 80%, transparent);
  color: var(--text-primary);
  font-size: 0.8rem;
  box-sizing: border-box;
  transition: border-color 150ms, box-shadow 150ms;
}
.hub-cf-filter-input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 25%, transparent);
}

.hub-cf-filter-sort-row {
  display: flex;
  gap: 16px;
}
.hub-cf-filter-sort-row label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.74rem;
  color: var(--text-primary);
  cursor: pointer;
  margin-bottom: 0;
}
.hub-cf-filter-sort-row input[type="radio"] {
  accent-color: var(--primary);
  width: 14px;
  height: 14px;
}

.hub-cf-filter-popover-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
  background: color-mix(in srgb, var(--bg-card) 50%, transparent);
}
.hub-cf-filter-btn-clear,
.hub-cf-filter-btn-apply {
  padding: 6px 14px;
  border: none;
  border-radius: var(--radius-sm, 6px);
  font-size: 0.74rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 150ms;
}
.hub-cf-filter-btn-clear {
  background: transparent;
  color: var(--text-muted);
  border: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
}
.hub-cf-filter-btn-clear:hover {
  color: var(--danger);
  border-color: var(--danger);
}
.hub-cf-filter-btn-apply {
  background: var(--primary);
  color: white;
}
.hub-cf-filter-btn-apply:hover {
  filter: brightness(1.1);
}

/* ============================================================
   TABLE FILTER POPOVER (DATE & PIPELINE) — Supplemental Styles
   ============================================================ */
.hub-cf-col-filterable {
  position: relative;
  cursor: pointer;
}

.hub-cf-th-inner {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: flex-start;
}

.hub-cf-filter-icon {
  background: transparent;
  border: none;
  color: var(--text-muted, #888);
  padding: 2px;
  cursor: pointer;
  border-radius: 4px;
  display: inline-flex;
  transition: all 0.2s;
}

.hub-cf-filter-icon:hover, .hub-cf-filter-icon.active {
  color: var(--primary, #00e676);
  background: color-mix(in srgb, var(--primary) 15%, transparent);
}

.hub-cf-filter-popover {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 999;
  width: 240px;
  background: var(--bg-card, #121212);
  border: 1px solid color-mix(in srgb, var(--text-muted) 20%, transparent);
  border-radius: 10px;
  padding: 16px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  gap: 16px;
  text-transform: none;
  font-weight: normal;
  color: var(--text-primary, #e0e0e0);
}

/* Add a tiny triangle arrow pointing up */
.hub-cf-filter-popover::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 16px;
  width: 10px;
  height: 10px;
  background: var(--bg-card, #121212);
  border-left: 1px solid color-mix(in srgb, var(--text-muted) 20%, transparent);
  border-top: 1px solid color-mix(in srgb, var(--text-muted) 20%, transparent);
  transform: rotate(45deg);
}

.cf-popover-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: left;
}

.cf-popover-group label {
  font-size: 0.75rem;
  color: var(--text-muted, #888);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-weight: 600;
}

.cf-popover-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cf-popover-row input[type="number"] {
  width: 100%;
  background: rgba(0,0,0,0.2);
  border: 1px solid color-mix(in srgb, var(--text-muted) 30%, transparent);
  color: var(--text-primary, #fff);
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 0.85rem;
  outline: none;
  transition: border-color 0.2s;
}

.cf-popover-row input[type="number"]:focus {
  border-color: var(--primary, #00e676);
}

.cf-popover-group label.cf-radio-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--text-primary, #e0e0e0);
  text-transform: none;
  font-weight: normal;
  cursor: pointer;
}

.cf-popover-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--text-muted) 20%, transparent);
}

/* Fix Clipping: Allow popovers to escape table wrappers */
.hub-cf-ledger.glass-card,
.hub-cf-view-wrapper,
.hub-cf-table-wrap,
.hub-cf-table {
  overflow: visible !important;
}

/* Custom Checkbox Design for Category Popover */
#filter-cat-list {
  max-height: 200px;
  overflow-y: auto;
  padding-right: 4px;
}
/* Sleek Scrollbar */
#filter-cat-list::-webkit-scrollbar { width: 4px; }
#filter-cat-list::-webkit-scrollbar-track { background: transparent; }
#filter-cat-list::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--text-muted) 30%, transparent); border-radius: 4px; }

.cf-category-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 6px;
  transition: background 0.2s;
  cursor: pointer;
}
.cf-category-item:hover {
  background: rgba(255, 255, 255, 0.05);
}

/* Hide native checkbox */
.cf-category-item input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--text-muted, #888);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  position: relative;
  flex-shrink: 0;
  margin: 0;
  margin-top: 3px;
  transition: all 0.2s;
}

/* Checked state */
.cf-category-item input[type="checkbox"]:checked {
  background: var(--primary, #00e676);
  border-color: var(--primary, #00e676);
}

/* Custom Checkmark */
.cf-category-item input[type="checkbox"]:checked::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 1px;
  width: 4px;
  height: 8px;
  border: solid #121212;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

.cf-category-label {
  font-size: 0.85rem;
  color: var(--text-primary, #e0e0e0);
  line-height: 1.4;
  word-break: break-word;
}

/* Table Header Filter Styles */
.hub-cf-th-inner {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: flex-start;
}

.hub-cf-filter-icon {
  background: transparent;
  border: none;
  color: var(--text-muted, #888);
  padding: 2px;
  cursor: pointer;
  border-radius: 4px;
  display: inline-flex;
  transition: all 0.2s;
}

.hub-cf-filter-icon:hover, .hub-cf-filter-icon.active {
  color: var(--primary, #00e676);
  background: color-mix(in srgb, var(--primary) 15%, transparent);
}

/* ============================================================
   PROFESSIONAL FILTER POPOVER STYLING
   ============================================================ */

/* Professional Input Styling */
.cf-input-styled {
  width: 100%;
  background: rgba(0, 0, 0, 0.3) !important;
  border: 1px solid color-mix(in srgb, var(--text-muted) 30%, transparent) !important;
  color: var(--text-primary) !important;
  padding: 8px 10px !important;
  border-radius: 6px !important;
  font-size: 0.85rem !important;
  outline: none;
  transition: border-color 0.2s;
  box-sizing: border-box;
}
.cf-input-styled:focus { border-color: var(--primary) !important; }

/* Vertical Radio Alignment */
.cf-radio-vertical-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
}
.cf-radio-vertical-group .cf-radio-label {
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--text-primary);
  cursor: pointer;
}
.cf-radio-vertical-group .cf-radio-label input[type="radio"] {
  accent-color: var(--primary);
  width: 14px;
  height: 14px;
}

/* Popover Action Buttons */
.cf-popover-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--text-muted) 20%, transparent);
}

/* Popover Row Layout */
.cf-popover-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.cf-popover-row .cf-input-styled { flex: 1; }
.cf-popover-row span { flex-shrink: 0; }

/* Category List Styling */
#filter-cat-list {
  max-height: 200px;
  overflow-y: auto;
  padding-right: 4px;
}
#filter-cat-list::-webkit-scrollbar { width: 4px; }
#filter-cat-list::-webkit-scrollbar-track { background: transparent; }
#filter-cat-list::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--text-muted) 30%, transparent); border-radius: 4px; }

.cf-category-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 6px;
  transition: background 0.2s;
  cursor: pointer;
}
.cf-category-item:hover { background: rgba(255, 255, 255, 0.05); }

.cf-category-item input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--text-muted, #888);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  position: relative;
  flex-shrink: 0;
  margin: 0;
  margin-top: 3px;
  transition: all 0.2s;
}
.cf-category-item input[type="checkbox"]:checked {
  background: var(--primary, #00e676);
  border-color: var(--primary, #00e676);
}
.cf-category-item input[type="checkbox"]:checked::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 1px;
  width: 4px;
  height: 8px;
  border: solid #121212;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.cf-category-label {
  font-size: 0.85rem;
  color: var(--text-primary, #e0e0e0);
  line-height: 1.4;
  word-break: break-word;
}

/* ============================================================
   GOLDEN BULLET: Scrollable Table + Sticky Headers + Unclipped Popovers
   ============================================================ */

/* 1. Enable internal scrolling with a safety net for vertical popover space */
.hub-cf-table-wrap {
  max-height: 450px !important;
  min-height: 380px !important; /* Guarantees enough vertical space for the longest popover to drop down */
  overflow-y: auto !important;
  overflow-x: hidden !important;
}

/* 2. Sticky Headers: Keep filters visible while scrolling */
.hub-cf-table th {
  position: sticky !important;
  top: 0 !important;
  z-index: 20 !important;
  background: var(--bg-card, #121212) !important;
  box-shadow: 0 2px 4px rgba(0,0,0,0.3) !important;
}

/* 3. Horizontal Anti-Clipping: Force right-side popovers to open INWARD */
#popover-filter-cat,
#popover-filter-amt {
  left: auto !important;
  right: 0 !important;
}

/* 4. Left-side popovers open normally */
#popover-filter-date,
#popover-filter-desc {
  left: 0 !important;
  right: auto !important;
}

/* AI Advisor styles live in styles.css (section "AI ADVISOR v2" — .cfx-*) */
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-12px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* ============================================================
   CYBERPUNK HEATMAP — Calendar View
   ============================================================ */

/* View Toggle */
.hub-cf-view-toggle {
  display: inline-flex;
  background: color-mix(in srgb, var(--bg-elevated) 80%, transparent);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  padding: 2px;
  gap: 2px;
}

.hub-cf-view-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 500;
  font-family: var(--font-mono);
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: all 180ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
  white-space: nowrap;
}

.hub-cf-view-toggle-btn:hover {
  color: var(--text-primary);
  background: color-mix(in srgb, var(--primary, var(--accent-primary)) 10%, transparent);
}

.hub-cf-view-toggle-btn.active {
  color: var(--bg-deep, #0a0a0f);
  background: var(--primary, var(--accent-primary));
  box-shadow: 0 2px 12px color-mix(in srgb, var(--primary, var(--accent-primary)) 40%, transparent);
  font-weight: 700;
}

.hub-cf-view-toggle-btn:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}

.hub-cf-view-toggle-icon {
  font-size: 0.9rem;
  line-height: 1;
}

/* Heatmap Container */
.hub-cf-heatmap-wrap {
  width: 100%;
  overflow-x: auto;
}

.hub-cf-heatmap-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  margin: -16px -16px 16px -16px;
  border-bottom: 1px solid var(--glass-border);
  background: color-mix(in srgb, var(--bg-elevated) 60%, transparent);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  flex-wrap: wrap;
  gap: 12px;
}

.hub-cf-heatmap-month {
  font-family: var(--font-mono);
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-primary);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.hub-cf-heatmap-limit {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: color-mix(in srgb, var(--accent-primary) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent-primary) 30%, transparent);
  border-radius: var(--radius-md);
}

.hub-cf-heatmap-limit-label {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.hub-cf-heatmap-limit-value {
  font-family: var(--font-mono);
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--accent-primary);
  text-shadow: 0 0 12px color-mix(in srgb, var(--accent-primary) 60%, transparent);
}

.hub-cf-heatmap-limit-unit {
  font-size: 0.72rem;
  color: var(--text-muted);
}

.hub-cf-heatmap-edit-limit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 150ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
  margin-left: 4px;
}

.hub-cf-heatmap-edit-limit:hover {
  color: var(--accent-primary);
  background: color-mix(in srgb, var(--accent-primary) 15%, transparent);
  transform: scale(1.1);
}

.hub-cf-heatmap-edit-limit:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}

/* Heatmap Grid */
.hub-cf-heatmap-grid {
  padding: 0 8px 16px;
  position: relative;  /* Positioning context for tooltip */
}

.hub-cf-heatmap-day-headers {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-bottom: 8px;
}

.hub-cf-heatmap-day-header {
  text-align: center;
  font-size: 0.65rem;
  font-weight: 700;
  font-family: var(--font-mono);
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 6px 0;
}

.hub-cf-heatmap-cells {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

/* Heatmap Cells */
.hub-cf-heatmap-cell {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all 200ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
  position: relative;
  min-height: 44px;
  padding: 4px 2px;
  box-sizing: border-box;
}

.hub-cf-heatmap-cell:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
  z-index: 10;
}

.hub-cf-heatmap-cell--empty {
  background: transparent;
  cursor: default;
  pointer-events: none;
}

/* Level 0: Safe / Energy Conserved — Dark bg, glowing accent border */
.hub-cf-heatmap-cell--level-0 {
  background: color-mix(in srgb, var(--bg-surface) 90%, transparent);
  border: 1.5px solid var(--accent-primary);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--accent-primary) 20%, transparent),
    0 0 8px color-mix(in srgb, var(--accent-primary) 15%, transparent);
}

.hub-cf-heatmap-cell--level-0:hover {
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--accent-primary) 40%, transparent),
    0 0 16px color-mix(in srgb, var(--accent-primary) 30%, transparent);
  transform: scale(1.05);
}

/* Level 1: Under 50% — Dim Amber/Orange */
.hub-cf-heatmap-cell--level-1 {
  background: linear-gradient(145deg,
    color-mix(in srgb, #ffb300 15%, var(--bg-surface)),
    color-mix(in srgb, #ffb300 8%, var(--bg-surface))
  );
  border: 1px solid color-mix(in srgb, #ffb300 30%, transparent);
}

.hub-cf-heatmap-cell--level-1:hover {
  box-shadow: 0 0 12px color-mix(in srgb, #ffb300 40%, transparent);
  transform: scale(1.05);
  border-color: color-mix(in srgb, #ffb300 50%, transparent);
}

/* Level 2: 50-100% — Red/Warning */
.hub-cf-heatmap-cell--level-2 {
  background: linear-gradient(145deg,
    color-mix(in srgb, var(--danger) 20%, var(--bg-surface)),
    color-mix(in srgb, var(--danger) 10%, var(--bg-surface))
  );
  border: 1px solid color-mix(in srgb, var(--danger) 40%, transparent);
}

.hub-cf-heatmap-cell--level-2:hover {
  box-shadow: 0 0 14px color-mix(in srgb, var(--danger) 45%, transparent);
  transform: scale(1.05);
  border-color: color-mix(in srgb, var(--danger) 60%, transparent);
}

/* Level 3: Over Limit — Neon danger + pulse animation */
.hub-cf-heatmap-cell--level-3 {
  background: linear-gradient(145deg,
    color-mix(in srgb, var(--danger) 30%, var(--bg-surface)),
    color-mix(in srgb, var(--danger) 18%, var(--bg-surface))
  );
  border: 2px solid var(--danger);
  box-shadow:
    0 0 16px color-mix(in srgb, var(--danger) 50%, transparent),
    inset 0 0 24px color-mix(in srgb, var(--danger) 15%, transparent);
  animation: cfHeatmapPulse 2s ease-in-out infinite;
}

@keyframes cfHeatmapPulse {
  0%, 100% {
    box-shadow:
      0 0 16px color-mix(in srgb, var(--danger) 50%, transparent),
      inset 0 0 24px color-mix(in srgb, var(--danger) 15%, transparent);
    border-color: var(--danger);
  }
  50% {
    box-shadow:
      0 0 28px color-mix(in srgb, var(--danger) 70%, transparent),
      inset 0 0 32px color-mix(in srgb, var(--danger) 25%, transparent);
    border-color: color-mix(in srgb, var(--danger) 80%, #fff);
  }
}

.hub-cf-heatmap-cell--level-3:hover {
  animation: none;
  transform: scale(1.05);
  box-shadow:
    0 0 32px color-mix(in srgb, var(--danger) 80%, transparent),
    inset 0 0 40px color-mix(in srgb, var(--danger) 30%, transparent);
}

/* Today indicator */
.hub-cf-heatmap-cell--today {
  position: relative;
}

.hub-cf-heatmap-cell--today::before {
  content: '';
  position: absolute;
  top: 2px;
  right: 2px;
  width: 6px;
  height: 6px;
  background: var(--accent-primary);
  border-radius: 50%;
  box-shadow: 0 0 8px var(--accent-primary);
  animation: cfTodayPulse 1.5s ease-in-out infinite;
}

@keyframes cfTodayPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.6; transform: scale(0.8); }
}

/* Selected cell (clicked for filtering) */
.hub-cf-heatmap-cell--selected {
  outline: 2px solid var(--accent-secondary);
  outline-offset: -2px;
  box-shadow:
    0 0 0 2px var(--accent-secondary),
    0 0 20px color-mix(in srgb, var(--accent-secondary) 40%, transparent) !important;
}

.hub-cf-heatmap-cell-day {
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1;
  z-index: 1;
}

.hub-cf-heatmap-cell--level-0 .hub-cf-heatmap-cell-day { color: var(--accent-primary); }
.hub-cf-heatmap-cell--level-1 .hub-cf-heatmap-cell-day { color: #ffb300; }
.hub-cf-heatmap-cell--level-2 .hub-cf-heatmap-cell-day { color: var(--danger); }
.hub-cf-heatmap-cell--level-3 .hub-cf-heatmap-cell-day { color: #fff; text-shadow: 0 0 4px var(--danger); }

.hub-cf-heatmap-cell-amount {
  font-family: var(--font-mono);
  font-size: 0.58rem;
  font-weight: 500;
  color: var(--text-muted);
  margin-top: 2px;
  line-height: 1;
  opacity: 0.8;
}

.hub-cf-heatmap-cell--level-3 .hub-cf-heatmap-cell-amount { color: color-mix(in srgb, #fff 80%, var(--danger)); }

/* Heatmap Legend */
.hub-cf-heatmap-legend {
  display: flex;
  justify-content: center;
  gap: 24px;
  padding: 16px;
  flex-wrap: wrap;
}

.hub-cf-heatmap-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.7rem;
  color: var(--text-secondary);
  white-space: nowrap;
}

.hub-cf-heatmap-legend-color {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  flex-shrink: 0;
  border: 1px solid var(--glass-border);
}

.hub-cf-heatmap-legend-level-0 {
  background: color-mix(in srgb, var(--bg-surface) 90%, transparent);
  border-color: var(--accent-primary);
  box-shadow: 0 0 8px color-mix(in srgb, var(--accent-primary) 20%, transparent);
}

.hub-cf-heatmap-legend-level-1 {
  background: linear-gradient(145deg, color-mix(in srgb, #ffb300 15%, var(--bg-surface)), color-mix(in srgb, #ffb300 8%, var(--bg-surface)));
  border-color: color-mix(in srgb, #ffb300 30%, transparent);
}

.hub-cf-heatmap-legend-level-2 {
  background: linear-gradient(145deg, color-mix(in srgb, var(--danger) 20%, var(--bg-surface)), color-mix(in srgb, var(--danger) 10%, var(--bg-surface)));
  border-color: color-mix(in srgb, var(--danger) 40%, transparent);
}

.hub-cf-heatmap-legend-level-3 {
  background: linear-gradient(145deg, color-mix(in srgb, var(--danger) 30%, var(--bg-surface)), color-mix(in srgb, var(--danger) 18%, var(--bg-surface)));
  border-color: var(--danger);
  box-shadow: 0 0 10px color-mix(in srgb, var(--danger) 40%, transparent);
  animation: cfHeatmapPulse 2s ease-in-out infinite;
}

/* Mobile responsiveness */
@media (max-width: 768px) {
  .hub-cf-heatmap-cell {
    min-height: 36px;
    padding: 2px 1px;
  }

  .hub-cf-heatmap-day-header {
    font-size: 0.55rem;
    padding: 4px 0;
  }

  .hub-cf-heatmap-cell-day {
    font-size: 0.75rem;
  }

  .hub-cf-heatmap-cell-amount {
    font-size: 0.5rem;
  }

  .hub-cf-heatmap-limit {
    padding: 4px 8px;
    gap: 6px;
  }

  .hub-cf-heatmap-limit-value {
    font-size: 0.8rem;
  }

  .hub-cf-view-toggle-btn {
    padding: 6px 10px;
    font-size: 0.7rem;
    gap: 4px;
  }

  .hub-cf-heatmap-legend {
    gap: 16px;
  }

  .hub-cf-heatmap-legend-item {
    font-size: 0.62rem;
  }

  .hub-cf-heatmap-legend-color {
    width: 12px;
    height: 12px;
  }
}

/* TRANSFERS (chuyển ví) → đã chuyển sang cashflow-styles.css, mục "TRANSFERS" */
`;
        document.head.appendChild(styleEl);
      }

// ══════════════════════════════════════════
      // HTML STRUCTURE (100% i18n-synced)
      // ══════════════════════════════════════════
      container.innerHTML = `
<div class="hub-cf-container">

  <!-- ═══ DASHBOARD — Summary Section ═══ -->
  <div class="hub-cf-dashboard glass-card cfd-host">
    <div class="cfd" id="cfd-root">

      <div class="cfd-head">
        <h3 class="cfd-title" data-i18n="cfdTitle">${_t('cfdTitle')}</h3>
        <button type="button" class="cfd-hide-btn" id="cfd-hide-btn" aria-pressed="false">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          <span id="cfd-hide-label">${_t('cfdHide')}</span>
        </button>
      </div>

      <div class="cfd-grid">

        <!-- Assets: Net Worth + allocation (Bank / Cash) + Savings -->
        <section class="cfd-card" aria-labelledby="cfd-assets-label">
          <div class="cfd-card-top"><span class="cfd-label" id="cfd-assets-label" data-i18n="cfdNetWorth">${_t('cfdNetWorth')}</span></div>
          <div class="cfd-hero">
            <span class="cfd-num cfd-hero-val" id="cf-networth">0 ₫</span>
            <button type="button" class="hub-cf-card-edit-btn cfd-edit" id="btn-edit-networth" data-target="net-worth" title="${_escHtml(_t('editNetWorthTitle'))}" aria-label="${_escHtml(_t('editNetWorthTitle'))}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>
          </div>
          <div class="cfd-alloc" id="cfd-alloc" aria-hidden="true"><i class="cfd-seg cfd-seg--bank" id="cfd-alloc-bank"></i><i class="cfd-seg cfd-seg--cash" id="cfd-alloc-cash"></i></div>
          <ul class="cfd-rows">
            <li class="cfd-row">
              <span class="cfd-row-name"><i class="cfd-dot cfd-dot--bank" aria-hidden="true"></i><span data-i18n="cfdBank">${_t('cfdBank')}</span></span>
              <span class="cfd-row-val"><span class="cfd-num" id="cf-bank-balance">0 ₫</span><span class="cfd-pct" id="cfd-pct-bank"></span><button type="button" class="hub-cf-card-edit-btn cfd-edit" id="btn-edit-bank" data-target="bank" title="${_escHtml(_t('editBankTitle'))}" aria-label="${_escHtml(_t('editBankTitle'))}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button></span>
            </li>
            <li class="cfd-row">
              <span class="cfd-row-name"><i class="cfd-dot cfd-dot--cash" aria-hidden="true"></i><span data-i18n="cfdCash">${_t('cfdCash')}</span></span>
              <span class="cfd-row-val"><span class="cfd-num" id="cf-cash-balance">0 ₫</span><span class="cfd-pct" id="cfd-pct-cash"></span><button type="button" class="hub-cf-card-edit-btn cfd-edit" id="btn-edit-cash" data-target="cash" title="${_escHtml(_t('editCashTitle'))}" aria-label="${_escHtml(_t('editCashTitle'))}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button></span>
            </li>
            <li class="cfd-row cfd-row--memo">
              <span class="cfd-row-name"><span data-i18n="cfdSavings">${_t('cfdSavings')}</span></span>
              <span class="cfd-row-val"><span class="cfd-num" id="cf-savings">0 ₫</span><button type="button" class="hub-cf-card-edit-btn cfd-edit" data-target="savings" title="${_escHtml(_t('editSavingsTitle'))}" aria-label="${_escHtml(_t('editSavingsTitle'))}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button></span>
            </li>
          </ul>
        </section>

        <!-- Cash flow: Remaining + Income / Expense -->
        <section class="cfd-card" aria-labelledby="cfd-flow-label">
          <div class="cfd-card-top">
            <span class="cfd-label" id="cfd-flow-label"><span data-i18n="cfdCashflow">${_t('cfdCashflow')}</span><span class="cfd-period" id="cfd-period"></span></span>
            <span class="cfd-chip" id="cfd-rate" hidden></span>
          </div>
          <div class="cfd-sub" data-i18n="cfdRemaining">${_t('cfdRemaining')}</div>
          <div class="cfd-hero"><span class="cfd-num cfd-hero-val" id="cfd-net">0 ₫</span></div>
          <div class="cfd-bars">
            <div class="cfd-bar-row">
              <div class="cfd-bar-top"><span data-i18n="cfdIncome">${_t('cfdIncome')}</span><span class="cfd-num" id="cf-income">0 ₫</span></div>
              <div class="cfd-track"><i class="cfd-fill cfd-fill--inc" id="cfd-bar-inc"></i></div>
            </div>
            <div class="cfd-bar-row">
              <div class="cfd-bar-top"><span data-i18n="cfdExpense">${_t('cfdExpense')}</span><span class="cfd-num cfd-neg" id="cf-expense">0 ₫</span></div>
              <div class="cfd-track"><i class="cfd-fill cfd-fill--exp" id="cfd-bar-exp"></i></div>
            </div>
          </div>

          <!-- Savings-rate trend -->
          <div class="cfd-trend" id="cfd-trend">
            <div class="cfd-trend-row">
              <span class="cfd-chip cfd-chip--tri" id="cfd-trend-chip" hidden></span>
              <div class="cfd-chart cfd-chart--mini" id="cfd-mini" role="img"></div>
              <button type="button" class="cfd-more" id="cfd-trend-toggle" aria-expanded="false" aria-controls="cfd-trend-detail">
                <span id="cfd-trend-toggle-label">${_t('cfdTrendMore')}</span>
                <svg class="cfd-more-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
            </div>
            <div class="cfd-trend-detail" id="cfd-trend-detail" hidden>
              <div class="cfd-detail-head"><span id="cfd-last6">${_t('cfdLast6')}</span><span class="cfd-target-lbl" id="cfd-target-lbl"></span></div>
              <div class="cfd-chart cfd-chart--big" id="cfd-bigchart" role="img"></div>
              <div class="cfd-chips" id="cfd-chips"></div>
              <div class="cfd-note-line" id="cfd-partial" hidden></div>
              <div class="cfd-why-title" id="cfd-why-title"></div>
              <div class="cfd-why" id="cfd-why"></div>
            </div>
          </div>
        </section>
      </div>

      <div class="cfd-strip">
        <div class="cfd-note cfd-unc cfd-note--jump" id="cf-uncategorized-card" role="button" tabindex="0">
          <span class="cfd-note-main">
            <svg class="cfd-unc-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path></svg>
            <span data-i18n="cfdUncategorized">${_t('cfdUncategorized')}</span>
          </span>
          <span class="cfd-note-val"><span class="cfd-num" id="cf-uncategorized-balance">0 ₫</span><span class="cfd-note-hint" data-i18n="cfdNeedsReview">${_t('cfdNeedsReview')}</span></span>
        </div>
        <div class="cfd-note cfd-debt cfd-note--jump" id="cf-debt-shortcut" role="button" tabindex="0">
          <span class="cfd-note-main"><span data-i18n="cfdDebt">${_t('cfdDebt')}</span></span>
          <span class="cfd-note-val"><span class="cfd-num" id="cf-debt-pending">${_formatVNFull(_getTotalPendingDebt())}</span></span>
        </div>
      </div>

    </div>
  </div>

  <!-- ═══ FIXED ENTRY ROW (Quick Entry + Add Detail) ═══ -->
  <div class="cf-entry-row">
    <div class="cfq" id="cfq">
      <div class="cfq-bar">
        <svg class="cfq-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z"></path></svg>
        <textarea id="cfq-input" class="cfq-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
               aria-label="${_escHtml(_t('cfqLabel'))}" aria-describedby="cfq-hint"
               data-i18n-placeholder="cfqPlaceholder" placeholder="${_escHtml(_t('cfqPlaceholder'))}" maxlength="1500"></textarea>
        <button type="button" class="cfq-clear" id="cfq-clear" hidden aria-label="${_escHtml(_t('cfqClear'))}" title="Esc">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
        <button type="button" class="cfq-save" id="cfq-save" disabled data-i18n="cfqSave">${_t('cfqSave')}</button>
      </div>
      <div class="cfq-preview" id="cfq-preview" aria-live="polite" hidden></div>
      <div class="cfq-done" id="cfq-done" role="status" hidden></div>
      <div class="cfq-hint" id="cfq-hint" data-i18n="cfqHint">${_t('cfqHint')}</div>
    </div>
    <button type="button" class="hub-cf-btn hub-cf-btn--add cf-entry-add" id="hub-cf-btn-add">
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <path d="M9 4v10M4 9h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <span data-i18n="addTxShort">${_t('addTxShort')}</span>
    </button>
  </div>

  <!-- ═══ 4-TAB SUB-NAVIGATION ═══ -->
  <nav class="cf-subnav" id="cf-subnav" role="tablist" aria-label="${_escHtml(_t('cfSubNavLabel'))}">
    <button type="button" class="cf-subnav-btn" role="tab" id="cf-subtab-ledger" data-subtab="ledger" aria-controls="cf-panel-ledger" aria-selected="true" tabindex="0">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
      <span data-i18n="cfSubLedger">${_t('cfSubLedger')}</span>
    </button>
    <button type="button" class="cf-subnav-btn" role="tab" id="cf-subtab-analytics" data-subtab="analytics" aria-controls="cf-panel-analytics" aria-selected="false" tabindex="-1">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>
      <span data-i18n="cfSubAnalytics">${_t('cfSubAnalytics')}</span>
    </button>
    <button type="button" class="cf-subnav-btn" role="tab" id="cf-subtab-planning" data-subtab="planning" aria-controls="cf-panel-planning" aria-selected="false" tabindex="-1">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>
      <span data-i18n="cfSubPlanning">${_t('cfSubPlanning')}</span>
      <span class="cf-subnav-badge" id="cf-nav-debt-badge" hidden></span>
    </button>
    <button type="button" class="cf-subnav-btn" role="tab" id="cf-subtab-ai" data-subtab="ai" aria-controls="cf-panel-ai" aria-selected="false" tabindex="-1">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>
      <span data-i18n="cfSubAI">${_t('cfSubAI')}</span>
    </button>
  </nav>

  <!-- ═══ SUB-TAB PANELS ═══ -->
  <div class="cf-panels" id="cf-panels">

    <!-- PANEL 1: TRANSACTION LEDGER -->
    <div class="cf-panel" id="cf-panel-ledger" data-panel="ledger" role="tabpanel" aria-labelledby="cf-subtab-ledger">
      <div class="hub-cf-ledger glass-card">
        <div class="hub-cf-ledger-header">
          <div class="hub-cf-ledger-left">
            <div class="hub-cf-month-bar">
              <button class="hub-cf-month-nav" id="hub-cf-month-prev" title="${_escHtml(_t('heatmapPrevMonth'))}" aria-label="${_escHtml(_t('heatmapPrevMonth'))}">◀</button>
              <span class="hub-cf-month-label" id="hub-cf-month-label"></span>
              <button class="hub-cf-month-nav" id="hub-cf-month-next" title="${_escHtml(_t('heatmapNextMonth'))}" aria-label="${_escHtml(_t('heatmapNextMonth'))}">▶</button>
            </div>
            <span class="hub-cf-ledger-count" id="hub-cf-tx-count">${_t('txCount_zero')}</span>
          </div>
          <div class="hub-cf-ledger-tools">
            <button class="hub-cf-btn hub-cf-btn--import" id="hub-cf-btn-import">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M9 2v12M5 10l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M3 14v1a1 1 0 001 1h10a1 1 0 001-1v-1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
              <span data-i18n="importXlsx">${_t('importXlsx')}</span>
              <input type="file" id="hub-cf-file-input" accept=".xlsx" style="display:none;" />
            </button>
            <button class="hub-cf-btn hub-cf-btn--export" id="hub-cf-btn-export">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M9 2v10M5 8l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M3 13v2a1 1 0 001 1h10a1 1 0 001-1v-2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
              <span data-i18n="exportXlsx">${_t('exportXlsx')}</span>
            </button>
          </div>
        </div>

        <!-- HISTORY VIEW -->
    <div class="hub-cf-view-wrapper" id="hub-cf-history-view">
      <div class="hub-cf-empty" id="hub-cf-empty-state" style="display:none;">
        <span class="hub-cf-empty-icon">📋</span>
        <p class="hub-cf-empty-text" data-i18n="noTxYet">${_t('noTxYet')}</p>
        <p class="hub-cf-empty-hint" data-i18n="noTxHint">${_t('noTxHint')}</p>
      </div>

      <div class="hub-cf-table-wrap" id="hub-cf-table-wrap" style="display:none;">
        <table class="hub-cf-table">
          <thead>
            <tr>
              <th class="hub-cf-col--date hub-cf-col-filterable">
                <div class="hub-cf-th-inner">
                  <span data-i18n="thDate">${_t('thDate')}</span>
                  <button class="hub-cf-filter-icon" id="btn-filter-date" aria-label="Filter Date">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  </button>
                </div>
                <div class="hub-cf-filter-popover glass" id="popover-filter-date" style="display:none; width: 220px;">
                  <div class="cf-popover-group">
                    <div class="cf-popover-row">
                      <input type="number" id="filter-date-from" data-i18n-placeholder="labelDateFrom" placeholder="${_t('labelDateFrom')}" min="1" max="31" class="cf-input-styled">
                      <span style="color: var(--text-muted);">-</span>
                      <input type="number" id="filter-date-to" data-i18n-placeholder="labelDateTo" placeholder="${_t('labelDateTo')}" min="1" max="31" class="cf-input-styled">
                    </div>
                  </div>
                  <div class="cf-popover-group cf-radio-vertical-group" style="margin-top: 8px;">
                    <label class="cf-radio-label"><input type="radio" name="filter-date-sort" value="desc" checked> <span data-i18n="sortNewest">${_t('sortNewest')}</span></label>
                    <label class="cf-radio-label"><input type="radio" name="filter-date-sort" value="asc"> <span data-i18n="sortOldest">${_t('sortOldest')}</span></label>
                  </div>
                  <div class="cf-popover-actions">
                    <button id="btn-filter-date-clear" class="hub-cf-modal-btn--cancel" style="padding:4px 12px; font-size:12px;" data-i18n="btnClear">${_t('btnClear')}</button>
                    <button id="btn-filter-date-apply" class="hub-cf-modal-btn--save" style="padding:4px 12px; font-size:12px;" data-i18n="btnApply">${_t('btnApply')}</button>
                  </div>
                </div>
              </th>
              <th class="hub-cf-col--desc hub-cf-col-filterable">
                <div class="hub-cf-th-inner">
                  <span data-i18n="thDesc">${_t('thDesc')}</span>
                  <button class="hub-cf-filter-icon" id="btn-filter-desc" aria-label="Filter Description">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>
                  </button>
                </div>
                <div class="hub-cf-filter-popover glass" id="popover-filter-desc" style="display:none; width: 220px;">
                  <div class="cf-popover-group">
                    <div class="cf-popover-row">
                      <input type="text" id="filter-desc-keyword" data-i18n-placeholder="placeholderKeyword" placeholder="${_t('placeholderKeyword')}" class="cf-input-styled">
                    </div>
                  </div>
                  <div class="cf-popover-actions">
                    <button id="btn-filter-desc-clear" class="hub-cf-modal-btn--cancel" style="padding:4px 12px; font-size:12px;" data-i18n="btnClear">${_t('btnClear')}</button>
                    <button id="btn-filter-desc-apply" class="hub-cf-modal-btn--save" style="padding:4px 12px; font-size:12px;" data-i18n="btnApply">${_t('btnApply')}</button>
                  </div>
                </div>
              </th>
              <th class="hub-cf-col--cat hub-cf-col-filterable">
                <div class="hub-cf-th-inner">
                  <span data-i18n="thCat">${_t('thCat')}</span>
                  <button class="hub-cf-filter-icon" id="btn-filter-cat" aria-label="Filter Category">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 12 12 17 22 12"></polyline><polyline points="2 17 12 22 22 17"></polyline></svg>
                  </button>
                </div>
                <div class="hub-cf-filter-popover glass" id="popover-filter-cat" style="display:none; width: 240px;">
                  <div class="cf-popover-group" id="filter-cat-list" style="max-height: 200px; overflow-y: auto; padding-right: 4px;"></div>
                  <div class="cf-popover-actions">
                    <button id="btn-filter-cat-clear" class="hub-cf-modal-btn--cancel" style="padding:4px 12px; font-size:12px;" data-i18n="btnClear">${_t('btnClear')}</button>
                    <button id="btn-filter-cat-apply" class="hub-cf-modal-btn--save" style="padding:4px 12px; font-size:12px;" data-i18n="btnApply">${_t('btnApply')}</button>
                  </div>
                </div>
              </th>
              <th class="hub-cf-col--amt hub-cf-col-filterable">
                <div class="hub-cf-th-inner">
                  <span data-i18n="thAmt">${_t('thAmt')}</span>
                  <button class="hub-cf-filter-icon" id="btn-filter-amt" aria-label="Filter Amount">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>
                  </button>
                </div>
                <div class="hub-cf-filter-popover glass" id="popover-filter-amt" style="display:none; width: 220px;">
                  <div class="cf-popover-group">
                    <div class="cf-popover-row">
                      <input type="number" id="filter-amt-min" data-i18n-placeholder="labelMin" placeholder="${_t('labelMin')}" min="0" class="cf-input-styled">
                      <span style="color: var(--text-muted);">-</span>
                      <input type="number" id="filter-amt-max" data-i18n-placeholder="labelMax" placeholder="${_t('labelMax')}" min="0" class="cf-input-styled">
                    </div>
                  </div>
                  <div class="cf-popover-group cf-radio-vertical-group" style="margin-top: 8px;">
                    <label class="cf-radio-label"><input type="radio" name="sort-amt" value="desc"> <span data-i18n="sortHighest">${_t('sortHighest')}</span></label>
                    <label class="cf-radio-label"><input type="radio" name="sort-amt" value="asc"> <span data-i18n="sortLowest">${_t('sortLowest')}</span></label>
                    <label class="cf-radio-label"><input type="radio" name="sort-amt" value="none" checked> <span data-i18n="sortNone">${_t('sortNone')}</span></label>
                  </div>
                  <div class="cf-popover-actions">
                    <button id="btn-filter-amt-clear" class="hub-cf-modal-btn--cancel" style="padding:4px 12px; font-size:12px;" data-i18n="btnClear">${_t('btnClear')}</button>
                    <button id="btn-filter-amt-apply" class="hub-cf-modal-btn--save" style="padding:4px 12px; font-size:12px;" data-i18n="btnApply">${_t('btnApply')}</button>
                  </div>
                </div>
              </th>
              <th class="hub-cf-col--act"></th>
            </tr>
          </thead>
          <tbody id="hub-cf-tx-body"></tbody>
        </table>
      </div>
    </div>

      </div>
    </div>

    <!-- PANEL 2: ANALYTICS (Chart / Heatmap + Category Breakdown) -->
    <div class="cf-panel" id="cf-panel-analytics" data-panel="analytics" role="tabpanel" aria-labelledby="cf-subtab-analytics" hidden>
      <!-- ═══ REAL-TIME CHART / HEATMAP ═══ -->
      <div class="hub-cf-chart-section glass-card cfc">
        <div class="hub-cf-chart-header cfc-head">
          <div class="cfc-titles">
            <h4 class="hub-cf-chart-title" data-i18n="chartTitle">${_t('chartTitle')}</h4>
            <p class="cfc-sub" id="cfc-sub"></p>
          </div>

          <div class="hub-cf-view-toggle" role="group" aria-label="View Mode">
            <button type="button" class="hub-cf-view-toggle-btn active" data-view="chart" aria-pressed="true">
              <svg class="hub-cf-view-toggle-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>
              <span class="hub-cf-view-toggle-label" data-i18n="viewChart">${_t('viewChart')}</span>
            </button>
            <button type="button" class="hub-cf-view-toggle-btn" data-view="heatmap" aria-pressed="false">
              <svg class="hub-cf-view-toggle-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
              <span class="hub-cf-view-toggle-label" data-i18n="viewHeatmap">${_t('viewHeatmap')}</span>
            </button>
          </div>

          <select class="hub-cf-chart-filter" id="hub-cf-chart-filter" aria-label="${_escHtml(_t('chartTitle'))}">
            <option value="day" ${_chartFilter === 'day' ? 'selected' : ''} data-i18n="chartDay">${_t('chartDay')}</option>
            <option value="month" ${_chartFilter === 'month' ? 'selected' : ''} data-i18n="chartMonth">${_t('chartMonth')}</option>
            <option value="year" ${_chartFilter === 'year' ? 'selected' : ''} data-i18n="chartYear">${_t('chartYear')}</option>
          </select>
        </div>

        <!-- Chart View -->
        <div class="hub-cf-chart-canvas-wrap cfc-view" id="hub-cf-chart-view" style="display: block;">
          <div class="cfc-kpis" id="cfc-kpis"></div>
          <div class="cfc-legend" id="cfc-legend" role="group" aria-label="Legend"></div>
          <div class="cfc-canvas-box">
            <canvas id="hub-cf-chart-canvas" role="img"></canvas>
            <div class="cfc-empty" id="cfc-empty" hidden>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>
              <strong data-i18n="cfcEmptyTitle">${_t('cfcEmptyTitle')}</strong>
              <span data-i18n="cfcEmptyHint">${_t('cfcEmptyHint')}</span>
            </div>
          </div>
          <p class="cfc-hint" id="cfc-hint"></p>
        </div>

        <!-- Heatmap View -->
        <div class="hub-cf-heatmap-wrap" id="hub-cf-heatmap-view" style="display: none;">
          <div class="hub-cf-heatmap-header">
            <div class="hub-cf-heatmap-nav" role="group" aria-label="${_escHtml(_t('heatmapPickMonth'))}">
              <button type="button" class="hub-cf-heatmap-nav-btn" id="hub-cf-heatmap-prev" aria-label="${_escHtml(_t('heatmapPrevMonth'))}" title="${_escHtml(_t('heatmapPrevMonth'))}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </button>
              <button type="button" class="hub-cf-heatmap-month-btn" id="hub-cf-heatmap-month-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="hub-cf-heatmap-picker" title="${_escHtml(_t('heatmapPickMonth'))}">
                <span class="hub-cf-heatmap-month" id="hub-cf-heatmap-month-label"></span>
                <svg class="hub-cf-heatmap-month-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
              <button type="button" class="hub-cf-heatmap-nav-btn" id="hub-cf-heatmap-next" aria-label="${_escHtml(_t('heatmapNextMonth'))}" title="${_escHtml(_t('heatmapNextMonth'))}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
              <button type="button" class="hub-cf-heatmap-today" id="hub-cf-heatmap-today" data-i18n="heatmapThisMonth" hidden>${_t('heatmapThisMonth')}</button>
              <div class="hub-cf-heatmap-picker" id="hub-cf-heatmap-picker" role="dialog" aria-label="${_escHtml(_t('heatmapPickMonth'))}" hidden></div>
            </div>
            <div class="heatmap-limit-pill" id="hub-cf-heatmap-limit-pill" tabindex="0" role="button">
              <span class="heatmap-limit-label" data-i18n="heatmapDailyLimit">${_t('heatmapDailyLimit')}</span>
              <span class="heatmap-limit-value" id="hub-cf-heatmap-limit-value">500.0k</span>
              <span class="heatmap-limit-unit" data-i18n="heatmapPerDay">${_t('heatmapPerDay')}</span>
              <span class="heatmap-limit-icon" aria-hidden="true">✏️</span>
            </div>
          </div>
          <div class="hub-cf-heatmap-grid" id="hub-cf-heatmap-grid" role="grid"></div>
          <div class="hub-cf-heatmap-legend" id="hub-cf-heatmap-legend" aria-hidden="true">
            <div class="hub-cf-heatmap-legend-item">
              <span class="hub-cf-heatmap-legend-color hub-cf-heatmap-legend-level-0"></span>
              <span data-i18n="heatmapLevel0">${_t('heatmapLevel0')}</span>
            </div>
            <div class="hub-cf-heatmap-legend-item">
              <span class="hub-cf-heatmap-legend-color hub-cf-heatmap-legend-level-1"></span>
              <span data-i18n="heatmapLevel1">${_t('heatmapLevel1')}</span>
            </div>
            <div class="hub-cf-heatmap-legend-item">
              <span class="hub-cf-heatmap-legend-color hub-cf-heatmap-legend-level-2"></span>
              <span data-i18n="heatmapLevel2">${_t('heatmapLevel2')}</span>
            </div>
            <div class="hub-cf-heatmap-legend-item">
              <span class="hub-cf-heatmap-legend-color hub-cf-heatmap-legend-level-3"></span>
              <span data-i18n="heatmapLevel3">${_t('heatmapLevel3')}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="hub-cf-breakdown-card glass-card">
        <div class="hub-cf-breakdown-head">
          <p class="hub-cf-breakdown-title" data-i18n="categoryTitle">${_t('categoryTitle')}</p>
          <div class="hub-cf-month-bar hub-cf-month-bar--sm">
            <button type="button" class="hub-cf-month-nav" id="hub-cf-analytics-month-prev" title="${_escHtml(_t('heatmapPrevMonth'))}" aria-label="${_escHtml(_t('heatmapPrevMonth'))}">◀</button>
            <span class="hub-cf-month-label" id="hub-cf-analytics-month-label"></span>
            <button type="button" class="hub-cf-month-nav" id="hub-cf-analytics-month-next" title="${_escHtml(_t('heatmapNextMonth'))}" aria-label="${_escHtml(_t('heatmapNextMonth'))}">▶</button>
          </div>
        </div>
        <div class="hub-cf-category-breakdown" id="hub-cf-breakdown-section">
          <div id="hub-cf-breakdown-content"></div>
        </div>
      </div>
    </div>

    <!-- PANEL 3: PLANNING (Savings Goals + Pocket Debt Ledger) -->
    <div class="cf-panel" id="cf-panel-planning" data-panel="planning" role="tabpanel" aria-labelledby="cf-subtab-planning" hidden>
      <!-- ═══ SAVINGS GOALS ═══ -->
      <section class="cfg glass-card" id="cfg-goals" aria-labelledby="cfg-title"></section>

      <!-- ═══ POCKET DEBT LEDGER ═══ -->
      <section class="glass-card" id="hub-dot-debt-panel" aria-label="Dot debt ledger"></section>
      <div class="hub-cf-debt-ledger glass-card">
        <div class="hub-cf-debt-header">
          <div class="hub-cf-debt-heading">
            <h4 class="hub-cf-debt-title" data-i18n="ledgerTitle">${_pd_t('ledgerTitle')}</h4>
            <p class="hub-cf-debt-subtitle" id="dl-subtitle" aria-live="polite"></p>
          </div>
          <div class="hub-cf-debt-actions">
            <button class="hub-cf-btn hub-cf-btn--add-debt" id="hub-cf-btn-add-debt">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              <span data-i18n="btnAddDebt">${_pd_t('btnAddDebt')}</span>
            </button>
            <button class="hub-cf-btn hub-cf-btn--ghost hub-cf-debt-history-toggle" id="hub-cf-debt-history-toggle" data-i18n="toggleHistory" aria-label="${_pd_t('toggleHistory')}">${_pd_t('toggleHistory')}</button>
          </div>
        </div>

        <div class="dl" id="dl-root">
          <div class="dl-stats" id="dl-stats" hidden></div>
          <div class="dl-toolbar" id="dl-toolbar" hidden>
            <div class="dl-filters" id="dl-filters" role="group">
              <button type="button" class="dl-filter" data-filter="all" aria-pressed="true"></button>
              <button type="button" class="dl-filter" data-filter="overdue" aria-pressed="false"></button>
              <button type="button" class="dl-filter" data-filter="soon" aria-pressed="false"></button>
              <button type="button" class="dl-filter" data-filter="paid" aria-pressed="false"></button>
            </div>
            <div class="dl-tools">
              <label class="dl-search">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>
                <input type="search" id="dl-search" autocomplete="off" />
              </label>
              <select id="dl-sort" class="dl-sort"></select>
            </div>
          </div>
          <div class="dl-undo" id="dl-undo" role="status" aria-live="polite" hidden></div>
        </div>

        <div class="hub-cf-debt-empty" id="hub-cf-debt-empty-state" style="display:none;">
          <span class="hub-cf-debt-empty-icon">📓</span>
          <p class="hub-cf-debt-empty-text" data-i18n="noDebtsYet">${_pd_t('noDebtsYet')}</p>
          <p class="hub-cf-debt-empty-hint" data-i18n="noDebtsHint">${_pd_t('noDebtsHint')}</p>
        </div>

        <div class="dl-list-wrap" id="hub-cf-debt-table-wrap" style="display:none;">
          <div class="dl-list" id="hub-cf-debt-body" role="list"></div>
          <div class="dl-noresult" id="dl-noresult" hidden></div>
        </div>
      </div>
    </div>

    <!-- PANEL 4: AI FINANCIAL ADVISOR -->
    <div class="cf-panel" id="cf-panel-ai" data-panel="ai" role="tabpanel" aria-labelledby="cf-subtab-ai" hidden>
      <!-- ═══ AI FINANCIAL ADVISOR v2 ═══ -->
      ${_aiShellHTML()}
    </div>

  </div>
</div>

<div id="cfg-modal-root"></div>

<!-- ═══ AI KEY MANAGEMENT MODAL ═══ -->
<div id="cf-ai-key-modal" class="hub-cf-ai-key-modal" role="dialog" aria-modal="true" aria-label="${_escHtml(_t('aiKeyModalTitle'))}" style="display:none;">
  <div class="hub-cf-ai-key-modal-content glass">
    <div class="hub-cf-ai-key-modal-header">
      <h4 data-i18n="aiKeyModalTitle">${_t('aiKeyModalTitle')}</h4>
      <button id="cf-key-close" class="hub-cf-ai-key-modal-close" aria-label="Close">✕</button>
    </div>
    <div class="hub-cf-ai-key-modal-body">
      <div class="hub-cf-ai-key-group">
        <label for="cf-key-gemini" data-i18n="aiKeyGeminiLabel">${_t('aiKeyGeminiLabel')}</label>
        <input type="password" id="cf-key-gemini" class="hub-cf-ai-key-input" data-i18n-placeholder="aiKeyGeminiPlaceholder" placeholder="${_t('aiKeyGeminiPlaceholder')}" autocomplete="new-password" spellcheck="false">
      </div>
      <div class="hub-cf-ai-key-group">
        <label for="cf-key-nvidia" data-i18n="aiKeyNvidiaLabel">${_t('aiKeyNvidiaLabel')}</label>
        <input type="password" id="cf-key-nvidia" class="hub-cf-ai-key-input" data-i18n-placeholder="aiKeyNvidiaPlaceholder" placeholder="${_t('aiKeyNvidiaPlaceholder')}" autocomplete="new-password" spellcheck="false">
      </div>
      <div class="hub-cf-ai-key-actions">
        <button id="cf-key-save" class="hub-cf-ai-key-btn hub-cf-ai-key-btn--save" data-i18n="aiKeySave">${_t('aiKeySave')}</button>
        <button id="cf-key-clear" class="hub-cf-ai-key-btn hub-cf-ai-key-btn--clear" data-i18n="aiKeyClear">${_t('aiKeyClear')}</button>
        <button id="cf-key-close-bottom" class="hub-cf-ai-key-btn hub-cf-ai-key-btn--close" data-i18n="aiKeyClose">${_t('aiKeyClose')}</button>
      </div>
    </div>
  </div>
</div>

<!-- ═══ QUICK-ADD MODAL ═══ -->
<div class="hub-cf-overlay" id="hub-cf-overlay" role="dialog" aria-modal="true" aria-label="${_t('modalTitle')}" style="display:none;">
  <div class="hub-cf-modal glass">
    <div class="hub-cf-modal-header">
      <h3 class="hub-cf-modal-title" data-i18n="modalTitle">${_t('modalTitle')}</h3>
      <div class="hub-cf-tab-group">
        <button class="hub-cf-tab hub-cf-tab--active" data-tab="expense" id="hub-cf-tab-expense">
          <span class="hub-cf-tab-dot hub-cf-tab-dot--expense"></span>
          <span data-i18n="tabExpense">${_t('tabExpense')}</span>
        </button>
        <button class="hub-cf-tab" data-tab="income" id="hub-cf-tab-income">
          <span class="hub-cf-tab-dot hub-cf-tab-dot--income"></span>
          <span data-i18n="tabIncome">${_t('tabIncome')}</span>
        </button>
        <button class="hub-cf-tab" data-tab="transfer" id="hub-cf-tab-transfer">
          <span class="hub-cf-tab-dot hub-cf-tab-dot--transfer"></span>
          <span data-i18n="tabTransfer">${_t('tabTransfer')}</span>
        </button>
      </div>
      <button class="hub-cf-modal-close" id="hub-cf-modal-close" aria-label="Close modal">✕</button>
    </div>

    <div class="hub-cf-modal-body">
      <form id="hub-cf-form" autocomplete="off">
        <div class="hub-cf-form-group">
          <label class="hub-cf-form-label" for="hub-cf-amount" data-i18n="labelAmount">${_t('labelAmount')}</label>
          <input type="text" id="hub-cf-amount" class="hub-cf-form-input hub-cf-amount-input"
                 placeholder="0" required inputmode="numeric" />
        </div>
        <div class="hub-cf-form-group">
          <label class="hub-cf-form-label" for="hub-cf-date" data-i18n="labelDate">${_t('labelDate')}</label>
          <input type="date" id="hub-cf-date" class="hub-cf-form-input hub-cf-date-input" required />
        </div>
        <div class="hub-cf-form-group">
          <label class="hub-cf-form-label" for="hub-cf-desc" data-i18n="labelDesc">${_t('labelDesc')}</label>
          <input type="text" id="hub-cf-desc" class="hub-cf-form-input"
                 data-i18n-placeholder="placeholderDesc"
                 placeholder="${_t('placeholderDesc')}" maxlength="120" />
        </div>
        <div class="hub-cf-form-group" id="hub-cf-source-group">
          <label class="hub-cf-form-label" for="hub-cf-source" data-i18n="labelSource">${_t('labelSource')}</label>
          <select id="hub-cf-source" class="hub-cf-form-input hub-cf-source-select" required>
            <option value="uncategorized" data-i18n="sourceUncategorized">${_t('sourceUncategorized')}</option>
            <option value="bank" data-i18n="sourceBank">${_t('sourceBank')}</option>
            <option value="cash" data-i18n="sourceCash">${_t('sourceCash')}</option>
            <option value="savings" data-i18n="sourceSavings">${_t('sourceSavings')}</option>
          </select>
        </div>
        <div class="hub-cf-form-group" id="hub-cf-category-group">
          <label class="hub-cf-form-label" for="hub-cf-category" data-i18n="labelCategory">${_t('labelCategory')}</label>
          <select id="hub-cf-category" class="hub-cf-form-input hub-cf-category-select" required></select>
        </div>
        <div class="hub-cf-form-group hub-cf-transfer-group" id="hub-cf-transfer-group" style="display:none;">
          <div class="hub-cf-transfer-row">
            <div class="hub-cf-transfer-col">
              <label class="hub-cf-form-label" for="hub-cf-from" data-i18n="labelFrom">${_t('labelFrom')}</label>
              <select id="hub-cf-from" class="hub-cf-form-input"></select>
            </div>
            <button type="button" class="hub-cf-transfer-swap" id="hub-cf-transfer-swap" title="${_escHtml(_t('transferSwap'))}" aria-label="${_escHtml(_t('transferSwap'))}">⇄</button>
            <div class="hub-cf-transfer-col">
              <label class="hub-cf-form-label" for="hub-cf-to" data-i18n="labelTo">${_t('labelTo')}</label>
              <select id="hub-cf-to" class="hub-cf-form-input"></select>
            </div>
          </div>
          <p class="hub-cf-form-hint" id="hub-cf-transfer-hint" aria-live="polite"></p>
        </div>
        <div class="hub-cf-form-actions">
          <button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--cancel" id="hub-cf-btn-cancel" data-i18n="btnCancel">${_t('btnCancel')}</button>
          <button type="submit" class="hub-cf-modal-btn hub-cf-modal-btn--save" id="hub-cf-btn-save" data-i18n="btnSave">${_t('btnSave')}</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- ═══ ADD DEBT MODAL ═══ -->
<div class="hub-cf-overlay" id="hub-cf-debt-overlay" role="dialog" aria-modal="true" aria-label="${_pd_t('modalTitle')}" style="display:none;">
  <div class="hub-cf-modal hub-cf-debt-modal glass">
    <div class="hub-cf-modal-header">
      <h3 class="hub-cf-modal-title" data-i18n="modalTitle">${_pd_t('modalTitle')}</h3>
      <button class="hub-cf-modal-close" id="hub-cf-debt-modal-close" aria-label="Close modal">✕</button>
    </div>

    <div class="hub-cf-modal-body">
      <form id="hub-cf-debt-form" autocomplete="off" novalidate>

        <!-- ① Người vay + số tiền -->
        <div class="hub-cf-df-sec" role="group" aria-labelledby="hub-cf-df-t1">
          <h4 class="hub-cf-df-sec-title" id="hub-cf-df-t1" data-i18n="dfSecBorrower">${_pd_t('dfSecBorrower')}</h4>
          <div class="hub-cf-form-group">
            <label class="hub-cf-form-label" for="hub-cf-debt-debtor" data-i18n="labelDebtorName">${_pd_t('labelDebtorName')}</label>
            <input type="text" id="hub-cf-debt-debtor" class="hub-cf-form-input" list="hub-cf-debt-debtor-list"
                   data-i18n-placeholder="placeholderDebtor" placeholder="${_pd_t('placeholderDebtor')}" maxlength="80"
                   aria-required="true" aria-describedby="hub-cf-debt-err-debtor" />
            <datalist id="hub-cf-debt-debtor-list"></datalist>
            <p class="hub-cf-df-err" id="hub-cf-debt-err-debtor" role="alert" hidden></p>
          </div>
          <div class="hub-cf-form-group">
            <div class="hub-cf-df-labelrow">
              <label class="hub-cf-form-label" for="hub-cf-debt-amount" data-i18n="labelAmount">${_pd_t('labelAmount')}</label>
              <span class="hub-cf-df-live" id="hub-cf-debt-amount-live" aria-live="polite"></span>
            </div>
            <div class="hub-cf-df-field">
              <input type="text" id="hub-cf-debt-amount" class="hub-cf-form-input hub-cf-amount-input"
                     placeholder="${_pd_t('placeholderAmount')}" inputmode="numeric" aria-required="true" aria-describedby="hub-cf-debt-err-amount" />
              <span class="hub-cf-df-suffix" aria-hidden="true">₫</span>
            </div>
            <div class="hub-cf-df-chips" id="hub-cf-debt-amount-chips" role="group" aria-label="${_pd_t('dfQuick')}">
              <button type="button" class="hub-cf-df-chip" data-add="500000">+500K</button>
              <button type="button" class="hub-cf-df-chip" data-add="1000000">+1M</button>
              <button type="button" class="hub-cf-df-chip" data-add="5000000">+5M</button>
              <button type="button" class="hub-cf-df-chip" data-add="10000000">+10M</button>
            </div>
            <p class="hub-cf-df-err" id="hub-cf-debt-err-amount" role="alert" hidden></p>
          </div>
        </div>

        <!-- ② Nguồn tiền + lãi -->
        <div class="hub-cf-df-sec" role="group" aria-labelledby="hub-cf-df-t2">
          <h4 class="hub-cf-df-sec-title" id="hub-cf-df-t2" data-i18n="dfSecLoan">${_pd_t('dfSecLoan')}</h4>
          <div class="hub-cf-form-group">
            <label class="hub-cf-form-label" for="hub-cf-debt-lend-source" data-i18n="labelLendSource">${_pd_t('labelLendSource')}</label>
            <select id="hub-cf-debt-lend-source" class="hub-cf-form-input">
              <option value="bank" selected data-i18n="optionLendBank">${_pd_t('optionLendBank')}</option>
              <option value="cash" data-i18n="optionLendCash">${_pd_t('optionLendCash')}</option>
              <option value="none" data-i18n="optionLendNone">${_pd_t('optionLendNone')}</option>
            </select>
            <p class="hub-cf-df-wallet" id="hub-cf-debt-wallet-note" aria-live="polite"></p>
            <p class="hub-cf-form-hint" data-i18n="hintLend">${_pd_t('hintLend')}</p>
          </div>
          <div class="hub-cf-form-group">
            <label class="hub-cf-form-label" for="hub-cf-debt-interest" data-i18n="labelInterest">${_pd_t('labelInterest')}</label>
            <div class="hub-cf-debt-interest-row">
              <div class="hub-cf-df-field">
                <input type="text" id="hub-cf-debt-interest" class="hub-cf-form-input"
                       data-i18n-placeholder="placeholderInterest" placeholder="${_pd_t('placeholderInterest')}" inputmode="decimal" />
                <span class="hub-cf-df-suffix" id="hub-cf-debt-interest-unit" aria-hidden="true">%</span>
              </div>
              <div class="hub-cf-df-seg" id="hub-cf-debt-interest-seg" role="radiogroup" aria-label="${_pd_t('labelInterest')}">
                <button type="button" class="hub-cf-df-seg-btn" role="radio" data-type="pct" aria-checked="true" data-i18n="dfSegPct">${_pd_t('dfSegPct')}</button>
                <button type="button" class="hub-cf-df-seg-btn" role="radio" data-type="fixed" aria-checked="false" data-i18n="dfSegFixed">${_pd_t('dfSegFixed')}</button>
              </div>
            </div>
            <select id="hub-cf-debt-interest-type" class="hub-cf-df-sr" tabindex="-1" aria-hidden="true">
              <option value="pct" selected data-i18n="optInterestPct">${_pd_t('optInterestPct')}</option>
              <option value="fixed" data-i18n="optInterestFixed">${_pd_t('optInterestFixed')}</option>
            </select>
            <p class="hub-cf-debt-interest-preview" id="hub-cf-debt-interest-preview" aria-live="polite"></p>
          </div>
        </div>

        <!-- ③ Thời hạn -->
        <div class="hub-cf-df-sec" role="group" aria-labelledby="hub-cf-df-t3">
          <h4 class="hub-cf-df-sec-title" id="hub-cf-df-t3" data-i18n="dfSecSchedule">${_pd_t('dfSecSchedule')}</h4>
          <div class="hub-cf-form-grid">
            <div class="hub-cf-form-group">
              <label class="hub-cf-form-label" for="hub-cf-debt-date-borrowed" data-i18n="labelDateBorrowed">${_pd_t('labelDateBorrowed')}</label>
              <input type="date" id="hub-cf-debt-date-borrowed" class="hub-cf-form-input hub-cf-date-input" aria-required="true" />
            </div>
            <div class="hub-cf-form-group">
              <label class="hub-cf-form-label" for="hub-cf-debt-expected-return" data-i18n="labelExpectedReturn">${_pd_t('labelExpectedReturn')}</label>
              <input type="date" id="hub-cf-debt-expected-return" class="hub-cf-form-input hub-cf-date-input" aria-required="true" aria-describedby="hub-cf-debt-err-dates" />
            </div>
          </div>
          <div class="hub-cf-df-chips" id="hub-cf-debt-due-chips" role="group">
            <span class="hub-cf-df-chips-label" data-i18n="dfDueIn">${_pd_t('dfDueIn')}</span>
            <button type="button" class="hub-cf-df-chip" data-days="7" data-months="0"></button>
            <button type="button" class="hub-cf-df-chip" data-days="14" data-months="0"></button>
            <button type="button" class="hub-cf-df-chip" data-days="0" data-months="1"></button>
            <button type="button" class="hub-cf-df-chip" data-days="0" data-months="3"></button>
          </div>
          <p class="hub-cf-df-term" id="hub-cf-debt-term" aria-live="polite"></p>
          <p class="hub-cf-df-err" id="hub-cf-debt-err-dates" role="alert" hidden></p>
        </div>

        <!-- ④ Ghi chú -->
        <div class="hub-cf-form-group">
          <label class="hub-cf-form-label" for="hub-cf-debt-note" data-i18n="labelNote">${_pd_t('labelNote')}</label>
          <textarea id="hub-cf-debt-note" class="hub-cf-form-input hub-cf-textarea"
                    data-i18n-placeholder="placeholderNote"
                    placeholder="${_pd_t('placeholderNote')}" maxlength="200" rows="2"></textarea>
          <div class="hub-cf-df-count" id="hub-cf-debt-note-count" aria-hidden="true">0/200</div>
        </div>

        <!-- Tóm tắt trực tiếp -->
        <div class="hub-cf-df-summary" id="hub-cf-debt-summary" aria-live="polite"></div>

        <div class="hub-cf-form-actions">
          <button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--cancel" id="hub-cf-debt-btn-cancel" data-i18n="btnCancel">${_pd_t('btnCancel')}</button>
          <button type="submit" class="hub-cf-modal-btn hub-cf-modal-btn--save" id="hub-cf-debt-btn-save" data-i18n="btnSave">${_pd_t('btnSave')}</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- ═══ PAID HISTORY MODAL ═══ -->
<div class="hub-cf-overlay" id="hub-cf-debt-history-overlay" role="dialog" aria-modal="true" aria-label="${_pd_t('historyTitle')}" style="display:none;">
  <div class="hub-cf-modal hub-cf-debt-history-modal glass">
    <div class="hub-cf-modal-header">
      <h3 class="hub-cf-modal-title" data-i18n="historyTitle">${_pd_t('historyTitle')}</h3>
      <button class="hub-cf-modal-close" id="hub-cf-debt-history-modal-close" aria-label="${_pd_t('btnClose')}">✕</button>
    </div>
    <div class="hub-cf-modal-body">
      <div class="hub-cf-debt-history-modal-empty" id="hub-cf-debt-history-modal-empty" style="display:none;">
        <span class="hub-cf-debt-empty-icon">📓</span>
        <p class="hub-cf-debt-empty-text" data-i18n="emptyHistory">${_pd_t('emptyHistory')}</p>
      </div>
      <div class="hub-cf-debt-history-modal-list" id="hub-cf-debt-history-modal-list"></div>
    </div>
  </div>
</div>

<!-- ═══ DEBT RECOVERY MODAL ═══ -->
<div class="hub-cf-overlay" id="hub-cf-debt-recovery-overlay" role="dialog" aria-modal="true" aria-label="${_pd_t('recoveryTitle')}" style="display:none;">
  <div class="hub-cf-modal hub-cf-debt-recovery-modal glass">
    <div class="hub-cf-modal-header">
      <h3 class="hub-cf-modal-title" data-i18n="recoveryTitle">${_pd_t('recoveryTitle')}</h3>
      <button class="hub-cf-modal-close" id="hub-cf-debt-recovery-modal-close" aria-label="Close modal">✕</button>
    </div>
    <div class="hub-cf-modal-body">
      <form id="hub-cf-debt-recovery-form" autocomplete="off">
        <div class="hub-cf-form-group">
          <label class="hub-cf-form-label" for="debt-recovery-source" data-i18n="labelRecoverySource">${_pd_t('labelRecoverySource')}</label>
          <select id="debt-recovery-source" class="hub-cf-form-input" required>
            <option value="cash" data-i18n="optionCash">${_pd_t('optionCash')}</option>
            <option value="bank" selected data-i18n="optionBank">${_pd_t('optionBank')}</option>
          </select>
        </div>
        <div class="hub-cf-form-group">
          <label class="hub-cf-form-label" for="debt-recovery-interest" data-i18n="labelInterestCollect">${_pd_t('labelInterestCollect')}</label>
          <input type="text" id="debt-recovery-interest" class="hub-cf-form-input hub-cf-amount-input" value="0" inputmode="numeric" />
          <p class="hub-cf-form-hint" data-i18n="hintInterestCollect">${_pd_t('hintInterestCollect')}</p>
        </div>
        <p class="hub-cf-form-hint" data-i18n="hintRecoveryNoIncome">${_pd_t('hintRecoveryNoIncome')}</p>
        <p class="hub-cf-debt-interest-preview" id="debt-recovery-total" aria-live="polite"></p>
        <div class="hub-cf-form-actions">
          <button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--cancel" id="hub-cf-debt-recovery-btn-cancel" data-i18n="btnCancel">${_pd_t('btnCancel')}</button>
          <button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--save" id="hub-cf-debt-recovery-btn-confirm" data-i18n="btnConfirm">${_pd_t('btnConfirm')}</button>
        </div>
      </form>
    </div>
  </div>
</div>`;

      // ══════════════════════════════════════════
      // RESTORE AI ADVISOR STATE (persistent across tab switches)
      // ══════════════════════════════════════════
      // Load persisted AI state on first render
      if (!_aiState._initialized) {
        _loadAIState();
        _aiState._initialized = true;
      }

      // Restore AI Advisor UI from persistent state
      _restoreAIState();

      // ══════════════════════════════════════════
      // RENDER DATA INTO THE UI
      // ══════════════════════════════════════════
      _renderAllViews();

      // ══════════════════════════════════════════
      // BIND EVENT HANDLERS
      // ══════════════════════════════════════════
      _bindEvents();
      _bindGoalEvents();

      // ══════════════════════════════════════════
      // SET UP MODAL
      // ══════════════════════════════════════════
      _setupModal();

      // ══════════════════════════════════════════
      // INIT CHART
      // ══════════════════════════════════════════
      if (typeof Chart !== 'undefined') {
        _initChart();
      }
    },

    /* ──────────────────────────────────────────────
       destroy() — Cleanup on tab switch
       ────────────────────────────────────────────── */
    destroy: function () {
      if (_boundKeydown) {
        document.removeEventListener('keydown', _boundKeydown);
        _boundKeydown = null;
      }
      _destroyChart();
      _removeHeatmapTooltip();
      if (_boundHeatmapPickerOutside) {
        document.removeEventListener('pointerdown', _boundHeatmapPickerOutside);
        _boundHeatmapPickerOutside = null;
      }
      _container = null;
    }
  };

  // ============================================================
  //   RENDER HELPERS
  // ============================================================

  function _renderAllViews() {
    updateDashboardTotals();
    _refreshLedger();
    _refreshDebtSummary();
    _refreshDebtLedger();
    _refreshHeatmap();
    _renderSpendingPlan();
    _renderGoals();
  }

  /**
   * updateCashFlowLanguage(lang)
   *
   * Re-scans all elements with [data-i18n] inside the CashFlow container
   * and updates their textContent from the CASHFLOW_I18N dictionary.
   * Also re-renders dynamic sections (transactions, breakdown, chart).
   *
   * @param {'en'|'vi'} lang — the new language code
   */
  var _HTML_I18N_KEYS = { noTxHint: true, noDebtsHint: true, hintRecoveryNoIncome: true, hintLend: true, hintInterestCollect: true };
  var _DEBT_SCOPES = '.hub-cf-debt-ledger, #hub-cf-debt-overlay, #hub-cf-debt-history-overlay, #hub-cf-debt-recovery-overlay';

  function updateCashFlowLanguage(lang) {
    if (!lang) lang = _getCFLang();
    var dict = CASHFLOW_I18N[lang] || CASHFLOW_I18N['vi'];

    if (_container) {
      // 1. Dịch toàn bộ phần tử [data-i18n] thuộc CashFlow & AI Advisor (tách biệt với Pocket Debt)
      var els = _container.querySelectorAll('[data-i18n]');
      Array.prototype.forEach.call(els, function (el) {
        if (el.closest(_DEBT_SCOPES)) return;
        var key = el.getAttribute('data-i18n');
        if (key && dict[key] !== undefined) {
          if (_HTML_I18N_KEYS[key]) el.innerHTML = dict[key];
          else el.textContent = dict[key];
        }
      });

      // 2. Dịch toàn bộ thuộc tính placeholder có [data-i18n-placeholder]
      var phEls = _container.querySelectorAll('[data-i18n-placeholder]');
      Array.prototype.forEach.call(phEls, function (el) {
        if (el.closest(_DEBT_SCOPES)) return;
        var key = el.getAttribute('data-i18n-placeholder');
        if (key && dict[key] !== undefined) {
          el.setAttribute('placeholder', dict[key]);
        }
      });

      // 3. Cập nhật tooltip các nút chỉnh sửa số dư trên Dashboard
      var nwBtn = _qs('#btn-edit-networth');
      if (nwBtn) { nwBtn.title = dict.editNetWorthTitle; nwBtn.setAttribute('aria-label', dict.editNetWorthTitle); }
      var bankBtn = _qs('#btn-edit-bank');
      if (bankBtn) { bankBtn.title = dict.editBankTitle; bankBtn.setAttribute('aria-label', dict.editBankTitle); }
      var cashBtn = _qs('#btn-edit-cash');
      if (cashBtn) { cashBtn.title = dict.editCashTitle; cashBtn.setAttribute('aria-label', dict.editCashTitle); }
      var savBtn = _qs('.hub-cf-card-edit-btn[data-target="savings"]');
      if (savBtn) { savBtn.title = dict.editSavingsTitle; savBtn.setAttribute('aria-label', dict.editSavingsTitle); }
      var cfqInp = _qs('#cfq-input'), cfqClr = _qs('#cfq-clear');
      if (cfqInp && dict.cfqLabel) cfqInp.setAttribute('aria-label', dict.cfqLabel);
      if (cfqClr && dict.cfqClear) cfqClr.setAttribute('aria-label', dict.cfqClear);
    }

    // 4. Cập nhật lại các tùy chọn danh mục và bộ lọc
    _populateCategories();
    _populateCategoryFilterOptions();
    if (_activeTab === 'transfer') _refreshTransferSelects(null, null);

    // 5. Render lại tất cả vùng động (Lịch sử, Biểu đồ, Heatmap, Sổ nợ, Kế hoạch AI)
    _refreshLedger();
    _updateChart();
    _refreshHeatmap();
    _updateDebtLanguage();
    updateDashboardTotals();
    _cfqRender();
    _renderSpendingPlan();
    _renderGoals();
    _renderAIQuickChips();
    _updateAIStatus();

    var _hb = document.getElementById('cfd-hide-label'), _hr = document.getElementById('cfd-root');
    if (_hb && _hr) _hb.textContent = _hr.classList.contains('cfd--hidden') ? _t('cfdShow') : _t('cfdHide');
    var _tb = document.getElementById('cfd-trend-toggle');
    if (_tb) _cfdSetTrendOpen(_tb.getAttribute('aria-expanded') === 'true');
  }

  // Expose updateCashFlowLanguage as a public module method
  module.updateLanguage = updateCashFlowLanguage;

  // Also expose on window for legacy callers
  window.cashFlowI18n = updateCashFlowLanguage;

  /**
   * ═══ GLOBAL EVENT BUS — hubLanguageChanged ═══
   *
   * app.js dispatches `new CustomEvent('hubLanguageChanged', { detail: lang })`
   * whenever the user flips the EN ↔ VI toggle in Settings & Backup.
   * This listener picks it up and re-renders the entire CashFlow UI.
   */
  window.addEventListener('hubLanguageChanged', function (e) {
    if (e.detail === 'en' || e.detail === 'vi') {
      // Mirror the language to hubos_lang for getCFLang() to read
      try { localStorage.setItem('hubos_lang', e.detail); } catch (_) {}
      updateCashFlowLanguage(e.detail);
    }
  });

  /**
   * _computeLiveNetWorth()
   *
   * NEW FORMULA: Net Worth = Bank + Cash + Uncategorized + netWorthOffset
   * EXPLICITLY EXCLUDES Savings/Investments
   *
   * @returns {number} Current live net worth (liquid assets only)
   */
  function _computeLiveNetWorth() {
    if (!_data || !_data.transactions) return _cashFlowMeta.netWorthOffset || 0;

    // All-time balances per source (liquid assets only)
    var cashBalance = _calcCashBalance();
    var bankBalance = _calcBankBalance();
    var uncategorizedBalance = _calcUncategorizedBalance();

    // Net Worth = Bank + Cash + Uncategorized + offset
    return bankBalance + cashBalance + uncategorizedBalance + (_cashFlowMeta.netWorthOffset || 0);
  }

  // ── TREND BEGIN ─────────────────────────────────────────────
  // Tỷ lệ để dành theo tháng (display-only). Cùng quy tắc với thẻ tổng kết:
  // loại chuyển tiết kiệm (source 'savings' / danh mục tiết kiệm) và thu hồi nợ.
  function _cfdIsSavingsRelated(tx) {
    return tx.source === 'savings' || tx.category === 'tiet-kiem' || tx.category === 'Tiết kiệm' || tx.category === '🐷 Tiết kiệm';
  }
  function _cfdIsDebtRecovery(tx) { return tx.category === 'thu-no' || tx.category === 'Thu nợ'; }

  /** Tổng hợp một tháng; maxDay > 0 chỉ tính đến ngày đó (so sánh cùng kỳ). */
  function _cfdMonthAgg(year, month, maxDay) {
    var agg = { income: 0, expense: 0, byCat: {}, n: 0 };
    _getMonthTransactions(year, month).forEach(function (tx) {
      if (maxDay && (tx.day || 1) > maxDay) return;
      if (_cfdIsSavingsRelated(tx)) return;
      if (_isLoanOut(tx)) return;   // cho vay không phải chi tiêu
      var amt = Number(tx.amount) || 0;
      if (tx.type === 'income') { if (!_cfdIsDebtRecovery(tx)) agg.income += amt; }
      else { agg.expense += amt; agg.byCat[tx.category] = (agg.byCat[tx.category] || 0) + amt; }
      agg.n++;
    });
    return agg;
  }
  function _cfdRate(a) { return a.income > 0 ? (a.income - a.expense) / a.income * 100 : null; }
  function _cfdR1(v) { return Math.round(Math.abs(v) * 10) / 10; }
  function _cfdPct(v) { return String(_cfdR1(v)).replace('.', ',') + '%'; }
  function _cfdDelta(v) { return (v > 0 ? '+' : (v < 0 ? '−' : '')) + String(_cfdR1(v)).replace('.', ',') + ' ' + _t('cfdPts'); }
  function _cfdTri(up) {
    return '<svg class="cfd-tri" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="' + (up ? 'M6 2l5 8H1z' : 'M6 10L1 2h10z') + '" fill="currentColor"/></svg>';
  }
  function _cfdMonthLbl(m) { return _t('cfdMonthShort') + m.month; }

  /** Cột tỷ lệ để dành; big = có nhãn số + nhãn tháng. */
  function _cfdBarsHTML(rates, target, H, big) {
    var maxR = 10;
    rates.forEach(function (r) { if (r.rate != null && r.rate > maxR) maxR = r.rate; });
    maxR = Math.max(maxR * 1.1, target * 1.25);
    var cols = rates.map(function (r, i) {
      var cur = i === rates.length - 1;
      var h = r.rate == null ? 2 : (r.rate <= 0 ? 3 : Math.max(3, r.rate / maxR * H));
      var cls = 'cfd-bar' + (cur ? ' cfd-bar--cur' : '') + (r.rate != null && r.rate < 0 ? ' cfd-bar--neg' : '') + (r.rate == null ? ' cfd-bar--na' : '');
      var tip = _cfdMonthLbl(r.m) + ': ' + (r.rate == null ? '—' : (r.rate < 0 ? '−' : '') + _cfdPct(r.rate));
      var col = '<div class="cfd-col" title="' + _escHtml(tip) + '">';
      if (big) col += '<span class="cfd-col-val' + (cur ? ' is-cur' : '') + '">' + (r.rate == null ? '—' : (r.rate < 0 ? '−' : '') + _cfdPct(r.rate)) + '</span>';
      col += '<i class="' + cls + '" style="height:' + h.toFixed(1) + 'px"></i></div>';
      return col;
    }).join('');
    var line = '<div class="cfd-tline" style="bottom:' + (target / maxR * H).toFixed(1) + 'px"></div>';
    var html = '<div class="cfd-cols" style="height:' + (big ? H + 22 : H) + 'px">' + line + cols + '</div>';
    if (big) {
      html += '<div class="cfd-col-lbls">' + rates.map(function (r, i) {
        return '<span class="' + (i === rates.length - 1 ? 'is-cur' : '') + '">' + _escHtml(_cfdMonthLbl(r.m)) + (i === rates.length - 1 && r._partial ? ' *' : '') + '</span>';
      }).join('') + '</div>';
    }
    return html;
  }

  function _cfdSetTrendOpen(on) {
    var root = document.getElementById('cfd-trend'), det = document.getElementById('cfd-trend-detail');
    var btn = document.getElementById('cfd-trend-toggle'), lbl = document.getElementById('cfd-trend-toggle-label');
    if (!root || !det || !btn) return;
    det.hidden = !on;
    root.classList.toggle('cfd-trend--open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (lbl) lbl.textContent = on ? _t('cfdTrendLess') : _t('cfdTrendMore');
  }

  function _updateTrend() {
    var root = document.getElementById('cfd-trend');
    if (!root) return;
    var ym = _currentMonth || _currentYearMonth();
    var now = new Date();
    var isCur = ym.year === now.getFullYear() && ym.month === now.getMonth() + 1;
    var cutoff = isCur ? now.getDate() : 0;
    var target = _aiGetTargetRate();

    var rates = [];
    for (var i = 5; i >= 0; i--) {
      var m = _aiShiftMonth(ym, -i);
      var a = _cfdMonthAgg(m.year, m.month, 0);
      rates.push({ m: m, rate: _cfdRate(a), agg: a, _partial: i === 0 && isCur });
    }
    var cur = rates[5], pm = rates[4].m;
    var dim = new Date(pm.year, pm.month, 0).getDate();
    var curAgg = cutoff ? _cfdMonthAgg(ym.year, ym.month, cutoff) : cur.agg;
    var prevAgg = _cfdMonthAgg(pm.year, pm.month, cutoff ? Math.min(cutoff, dim) : 0);
    var prevRate = _cfdRate(prevAgg), curRate = _cfdRate(curAgg);

    // Nhóm chip so sánh
    var chips = [];
    var dPrev = (curRate != null && prevRate != null) ? curRate - prevRate : null;
    function triChip(d, text) {
      var tone = Math.abs(d) < 0.05 ? 'flat' : (d > 0 ? 'ok' : 'neg');
      return '<span class="cfd-chip cfd-chip--tri cfd-chip--' + tone + '">' + (tone === 'flat' ? '' : _cfdTri(d > 0)) + _escHtml(text) + '</span>';
    }
    if (dPrev != null) chips.push(triChip(dPrev, _cfdDelta(dPrev) + ' ' + _t('cfdVsMonth') + ' ' + _cfdMonthLbl(pm)));

    var past3 = [rates[2], rates[3], rates[4]].filter(function (r) { return r.rate != null; });
    if (curRate != null && past3.length) {
      var avg = past3.reduce(function (s, r) { return s + r.rate; }, 0) / past3.length;
      chips.push(triChip(curRate - avg, _cfdDelta(curRate - avg) + ' ' + _t('cfdVsAvg3')));
    }
    if (curRate != null) {
      var meets = curRate >= target;
      chips.push('<span class="cfd-chip ' + (meets ? 'cfd-chip--ok' : 'cfd-chip--flat') + '">' +
        _escHtml(meets ? _t('cfdMeetsTarget').replace('{t}', target) : _t('cfdBelowTarget').replace('{x}', _cfdR1(target - curRate).toString().replace('.', ',')).replace('{t}', target)) + '</span>');
    }
    var others = rates.slice(0, 5).filter(function (r) { return r.rate != null; }).map(function (r) { return r.rate; });
    if (cur.rate != null && others.length >= 2) {
      if (cur.rate >= Math.max.apply(null, others)) chips.push('<span class="cfd-chip cfd-chip--ok">' + _escHtml(_t('cfdBest6')) + '</span>');
      else if (cur.rate <= Math.min.apply(null, others)) chips.push('<span class="cfd-chip cfd-chip--neg">' + _escHtml(_t('cfdWorst6')) + '</span>');
    }

    // Dòng gọn: chip so sánh với tháng trước + 6 cột mini
    var topChip = document.getElementById('cfd-trend-chip');
    if (topChip) {
      if (dPrev != null) {
        var tone = Math.abs(dPrev) < 0.05 ? 'flat' : (dPrev > 0 ? 'ok' : 'neg');
        topChip.className = 'cfd-chip cfd-chip--tri cfd-chip--' + tone;
        topChip.innerHTML = (tone === 'flat' ? '' : _cfdTri(dPrev > 0)) + _escHtml(_cfdDelta(dPrev) + ' ' + _t('cfdVsMonth') + ' ' + _cfdMonthLbl(pm));
        topChip.hidden = false;
      } else {
        topChip.hidden = true;
      }
    }
    var aria = _t('cfdSaveRate6') + ': ' + rates.map(function (r) { return _cfdMonthLbl(r.m) + ' ' + (r.rate == null ? '—' : (r.rate < 0 ? '−' : '') + _cfdPct(r.rate)); }).join(', ') + '. ' + _t('cfdTargetLbl').replace('{t}', target);
    var mini = document.getElementById('cfd-mini'), big = document.getElementById('cfd-bigchart');
    if (mini) { mini.innerHTML = _cfdBarsHTML(rates, target, 40, false); mini.setAttribute('aria-label', aria); }
    if (big)  { big.innerHTML = _cfdBarsHTML(rates, target, 130, true);  big.setAttribute('aria-label', aria); }

    // Chi tiết
    var set = function (id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; };
    var last6 = document.getElementById('cfd-last6'); if (last6) last6.textContent = _t('cfdLast6');
    var tl = document.getElementById('cfd-target-lbl'); if (tl) tl.textContent = _t('cfdTargetLbl').replace('{t}', target);
    set('cfd-chips', chips.length ? chips.join('') : '<span class="cfd-muted-txt">' + _escHtml(_t('cfdNoData')) + '</span>');
    var partial = document.getElementById('cfd-partial');
    if (partial) { partial.hidden = !isCur; partial.textContent = isCur ? _t('cfdPartial').replace('{d}', cutoff) : ''; }

    var whyTitle = document.getElementById('cfd-why-title');
    if (whyTitle) whyTitle.textContent = _t('cfdWhy').replace('{m}', _cfdMonthLbl(pm));
    if (prevAgg.n === 0 || curAgg.n === 0) {
      set('cfd-why', '<div class="cfd-muted-txt">' + _escHtml(_t('cfdNoData')) + '</div>');
    } else {
      var ids = {};
      Object.keys(curAgg.byCat).forEach(function (k) { ids[k] = 1; });
      Object.keys(prevAgg.byCat).forEach(function (k) { ids[k] = 1; });
      var diffs = Object.keys(ids).map(function (k) { return { id: k, d: (curAgg.byCat[k] || 0) - (prevAgg.byCat[k] || 0) }; })
        .filter(function (x) { return Math.abs(x.d) >= 1; })
        .sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); }).slice(0, 3);
      set('cfd-why', diffs.length ? diffs.map(function (x) {
        var up = x.d > 0;   // chi tăng = xấu (đỏ), chi giảm = tốt (xanh)
        return '<div class="cfd-why-row"><span class="cfd-why-name"><span class="cfd-why-tri ' + (up ? 'is-bad' : 'is-good') + '">' + _cfdTri(up) + '</span>' +
          _escHtml(_categoryDisplayName(x.id, 'expense')) + '</span><span class="cfd-num cfd-why-amt ' + (up ? 'is-bad' : 'is-good') + '">' +
          (up ? '+' : '−') + _escHtml(_formatVNFull(Math.abs(x.d))) + '</span></div>';
      }).join('') : '<div class="cfd-muted-txt">' + _escHtml(_t('cfdNoData')) + '</div>');
    }
  }
  // ── TREND END ───────────────────────────────────────────────

  /** Derived, display-only values for the dashboard (allocation %, remaining, saved rate, bars, period).
   *  Reads numbers already computed by updateDashboardTotals — never recomputes balances. */
  function _updateDashboardExtras(m) {
    function set(id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; }
    function pct1(v) { return (Math.round(v * 10) / 10).toString().replace('.', ',') + '%'; }

    var bank = Number(m.bank) || 0, cash = Number(m.cash) || 0;
    var income = Number(m.income) || 0, expense = Number(m.expense) || 0;

    // Allocation of liquid assets (positive balances only, so the bar is always valid)
    var posBank = Math.max(bank, 0), posCash = Math.max(cash, 0), pos = posBank + posCash;
    var wb = pos > 0 ? posBank / pos * 100 : 0;
    var wc = pos > 0 ? posCash / pos * 100 : 0;
    var segB = document.getElementById('cfd-alloc-bank'), segC = document.getElementById('cfd-alloc-cash');
    if (segB) segB.style.width = wb + '%';
    if (segC) segC.style.width = wc + '%';
    set('cfd-pct-bank', pos > 0 && bank > 0 ? pct1(wb) : '');
    set('cfd-pct-cash', pos > 0 && cash > 0 ? pct1(wc) : '');

    // Remaining = Income − Expense (same totals as the cards; savings transfers & debt recovery already excluded)
    var net = income - expense;
    var netEl = document.getElementById('cfd-net');
    if (netEl) {
      netEl.textContent = (net > 0 ? '+' : '') + _formatVNFull(net);
      netEl.classList.toggle('cfd-pos', net > 0);
      netEl.classList.toggle('cfd-neg', net < 0);
    }
    var rateEl = document.getElementById('cfd-rate');
    if (rateEl) {
      if (income > 0) {
        rateEl.hidden = false;
        rateEl.textContent = _t('cfdSaved') + ' ' + pct1(net / income * 100);
        rateEl.classList.toggle('cfd-chip--neg', net < 0);
      } else {
        rateEl.hidden = true;
      }
    }
    var bi = document.getElementById('cfd-bar-inc'), be = document.getElementById('cfd-bar-exp');
    if (bi) bi.style.width = (income > 0 ? 100 : 0) + '%';
    if (be) be.style.width = (income > 0 ? Math.min(expense / income * 100, 100) : (expense > 0 ? 100 : 0)) + '%';

    // Period label follows the same window as the totals
    var label = '';
    if (_chartFilter === 'day') {
      label = _t('cfdPeriodDay');
    } else if (_chartFilter === 'year') {
      var yr = _currentMonth ? _currentMonth.year : new Date().getFullYear();
      label = _t('cfdYear') + ' ' + yr;
    } else {
      var ymx = _currentMonth || _currentYearMonth();
      label = _t('cfdMonth') + ' ' + String(ymx.month).padStart(2, '0') + '/' + ymx.year;
    }
    set('cfd-period', label ? ' · ' + label : '');

    _updateTrend();
  }

  function updateDashboardTotals() {
    // ═══ GUARD: no data yet ═══
    if (!_data || !_data.transactions) {
      _setTextById('cf-networth', '0 ₫');
      _setTextById('cf-savings',  '0 ₫');
      _setTextById('cf-bank-balance', '0 ₫');
      _setTextById('cf-cash-balance', '0 ₫');
      _setTextById('cf-uncategorized-balance', '0 ₫');
      _setTextById('cf-income',   '0 ₫');
      _setTextById('cf-expense',  '0 ₫');
      // Reset warning state
      const uncCard = document.getElementById('cf-uncategorized-card');
      if (uncCard) uncCard.classList.remove('hub-cf-card--has-uncategorized');
      _updateDashboardExtras({ bank: 0, cash: 0, income: 0, expense: 0 });
      return;
    }

    var txs = _data.transactions.filter(function (tx) { return tx.type !== 'transfer'; });

    // ── 1. Determine the time window based on active chart filter ──
    var filteredTxs = [];

    if (_chartFilter === 'day') {
      // Last 30 days
      var now = new Date();
      for (var i = 0; i < 30; i++) {
        var d = new Date(now);
        d.setDate(d.getDate() - i);
        var y = d.getFullYear();
        var m = d.getMonth() + 1;
        var dy = d.getDate();
        txs.forEach(function (tx) {
          if (tx.year === y && tx.month === m && tx.day === dy) {
            filteredTxs.push(tx);
          }
        });
      }

    } else if (_chartFilter === 'month') {
      // Current viewing month
      var ym = _currentMonth || _currentYearMonth();
      filteredTxs = txs.filter(function (tx) {
        return tx.year === ym.year && tx.month === ym.month;
      });

    } else if (_chartFilter === 'year') {
      // Current viewing year
      var year = _currentMonth ? _currentMonth.year : new Date().getFullYear();
      filteredTxs = txs.filter(function (tx) {
        return tx.year === year;
      });

    } else {
      // Fallback: use the viewing month
      var ymFallback = _currentMonth || _currentYearMonth();
      filteredTxs = txs.filter(function (tx) {
        return tx.year === ymFallback.year && tx.month === ymFallback.month;
      });
    }

    // ── 2. Sum income & expense from filtered transactions (time-windowed) ──
    // ACCOUNTING RULE: Internal transfers to/from Savings are NOT income/expense.
    // Exclude transactions where source === 'savings' OR category === 'Tiết kiệm' / '🐷 Tiết kiệm'.
    // ALSO EXCLUDE: Debt recovery ("🤝 Thu nợ") — this is an asset transfer, not revenue.
    var totalIncome = 0;
    var totalExpense = 0;
    var cashIncome = 0, cashExpense = 0, bankIncome = 0, bankExpense = 0, uncIncome = 0, uncExpense = 0, savingsIncome = 0, savingsExpense = 0;
    filteredTxs.forEach(function (tx) {
      var isSavingsRelated = tx.source === 'savings' ||
        tx.category === 'tiet-kiem' ||
        tx.category === 'Tiết kiệm' ||
        tx.category === '🐷 Tiết kiệm';

      // 🔑 Debt recovery is an asset transfer, not revenue — exclude from global Income
      var isDebtRecovery = tx.category === 'thu-no' || tx.category === 'Thu nợ';

      if (tx.type === 'income') {
        // Only count as global income if NOT an internal savings transfer AND NOT debt recovery
        if (!isSavingsRelated && !isDebtRecovery) {
          totalIncome += (tx.amount || 0);
        }
        if (tx.source === 'bank') bankIncome += tx.amount;
        else if (tx.source === 'cash') cashIncome += tx.amount;
        else if (tx.source === 'uncategorized') uncIncome += tx.amount;
        else if (tx.source === 'savings') savingsIncome += tx.amount;
      } else {
        // Only count as global expense if NOT an internal savings transfer
        if (!isSavingsRelated && !_isLoanOut(tx)) {   // 🔑 cho vay là chuyển tài sản, không phải chi tiêu
          totalExpense += (tx.amount || 0);
        }
        if (tx.source === 'bank') bankExpense += tx.amount;
        else if (tx.source === 'cash') cashExpense += tx.amount;
        else if (tx.source === 'uncategorized') uncExpense += tx.amount;
        else if (tx.source === 'savings') savingsExpense += tx.amount;
      }
    });

    // ── 3. Net Worth: NEW FORMULA — Liquid assets only (EXCLUDES Savings) ──
    //    Net Worth = Bank + Cash + Uncategorized + netWorthOffset
    var netWorth = _computeLiveNetWorth();

    // ── 4. All-time balances per source ──
    var cashBalance = _calcCashBalance();
    var bankBalance = _calcBankBalance();
    var uncategorizedBalance = _calcUncategorizedBalance();
    var savingsBalance = _calcSavingsBalance();

    // ── 5. Savings: dynamic calculation from transactions + initSavings ──
    var savings = savingsBalance;

    // ═══ 6. WRITE to DOM — full exact numbers, no abbreviation ═══
    _setTextById('cf-networth', _formatVNFull(netWorth));
    _setTextById('cf-savings', _formatVNFull(savings));
    _setTextById('cf-bank-balance', _formatVNFull(bankBalance));
    _setTextById('cf-cash-balance', _formatVNFull(cashBalance));
    _setTextById('cf-uncategorized-balance', _formatVNFull(uncategorizedBalance));
    _setTextById('cf-income', _formatVNFull(totalIncome));
    _setTextById('cf-expense', _formatVNFull(totalExpense));

    // Belt + suspenders
    _setText('#cf-networth', _formatVNFull(netWorth));
    _setText('#cf-savings', _formatVNFull(savings));
    _setText('#cf-bank-balance', _formatVNFull(bankBalance));
    _setText('#cf-cash-balance', _formatVNFull(cashBalance));
    _setText('#cf-uncategorized-balance', _formatVNFull(uncategorizedBalance));
    _setText('#cf-income', _formatVNFull(totalIncome));
    _setText('#cf-expense', _formatVNFull(totalExpense));

    // 🔑 Conditional warning for Uncategorized > 0
    const uncCard = document.getElementById('cf-uncategorized-card');
    if (uncCard) {
      if (uncategorizedBalance > 0) {
        uncCard.classList.add('hub-cf-card--has-uncategorized');
      } else {
        uncCard.classList.remove('hub-cf-card--has-uncategorized');
      }
    }

    _updateDashboardExtras({ bank: bankBalance, cash: cashBalance, income: totalIncome, expense: totalExpense });
  }

  /** Calculate savings & investments total */
  function _calcSavings() {
    // Sum nhà ở + tiết kiệm + đầu tư balance snapshots
    if (!_data || !_data.balanceSnapshots) return 0;
    return _data.balanceSnapshots
      .filter(function (s) { return s.accountId === 'tiet-kiem' || s.accountId === 'dau-tu'; })
      .reduce(function (sum, s) { return sum + (s.amount || 0); }, 0);
  }

  // ══════════════════════════════════════════════════════════════
  // DEBT COMPUTATION
  // ══════════════════════════════════════════════════════════════

  function _getTotalPendingDebt() {
    _ensureDebtData();
    return _data.debts
      .filter(function (d) { return _getDebtStatus(d) !== 'paid'; })
      .reduce(function (sum, d) { return sum + (Number(d.amount) || 0); }, 0);
  }

  function _getActiveDebts() {
    _ensureDebtData();
    return _data.debts
      .filter(function (d) { return _getDebtStatus(d) !== 'paid'; })
      .sort(function (a, b) {
        var statusA = _getDebtStatus(a);
        var statusB = _getDebtStatus(b);
        if (statusA === 'overdue' && statusB !== 'overdue') return -1;
        if (statusB === 'overdue' && statusA !== 'overdue') return 1;
        return new Date(a.expectedReturnDate) - new Date(b.expectedReturnDate);
      });
  }

  function _getPaidDebts() {
    _ensureDebtData();
    return _data.debts
      .filter(function (d) { return _getDebtStatus(d) === 'paid'; })
      .sort(function (a, b) { return (b.paidAt || 0) - (a.paidAt || 0); });
  }

  function _refreshLedger() {
    _updateMonthLabel();
    _refreshTransactions();
    _renderCategoryBreakdown();
    // Ensure correct view visibility on data refresh
    if (typeof _switchLedgerView === 'function') {
      _switchLedgerView(_ledgerView || 'ledger');
    }
  }

  function _updateMonthLabel() {
    var months = _heatmapMonthNames(false);
    var label = months[_currentMonth.month - 1] + ' ' + _currentMonth.year;
    _setTextById('hub-cf-month-label', label);
    _setTextById('hub-cf-analytics-month-label', label);
  }

  function _refreshTransactions() {
    var rawMonthTxs = _getMonthLedgerTransactions(_currentMonth.year, _currentMonth.month);
    var txs = typeof _getFilteredAndSortedTransactions === 'function' ? _getFilteredAndSortedTransactions() : rawMonthTxs;
    var emptyEl = _qs('#hub-cf-empty-state');
    var tableEl = _qs('#hub-cf-table-wrap');
    var tbody   = _qs('#hub-cf-tx-body');
    var countEl = _qs('#hub-cf-tx-count');

    if (!emptyEl || !tableEl || !tbody) return;

    if (rawMonthTxs.length === 0) {
      emptyEl.style.display = 'flex';
      tableEl.style.display = 'none';
      if (countEl) countEl.textContent = _t('txCount_zero');
      return;
    }

    if (txs.length === 0) {
      emptyEl.style.display = 'none';
      tableEl.style.display = '';
      if (countEl) countEl.textContent = _t('txCount_zero');
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:32px 16px; color:var(--text-muted);">' + _escHtml(_t('noFilterMatch')) + '</td></tr>';
      return;
    }

    emptyEl.style.display = 'none';
    tableEl.style.display = '';
    if (countEl) {
      countEl.textContent = txs.length === 1 ? _t('txCount_one') : (txs.length + ' ' + _t('txCount_other'));
    }

    var html = '';
    txs.forEach(function (tx) {
      var isTransfer = tx.type === 'transfer';
      var legacyLeg = !isTransfer && _isLegacySavingsLeg(tx);
      var rowClass = isTransfer ? 'hub-cf-tx-transfer'
        : (legacyLeg ? 'hub-cf-tx-transfer hub-cf-tx-legacyleg'
        : (tx.type === 'income' ? 'hub-cf-tx-income' : 'hub-cf-tx-expense'));
      var isExpense = tx.type === 'expense';
      var prefix = isTransfer ? '' : (isExpense ? '-' : '+');
      var amountFormatted = prefix + _formatVND(tx.amount).replace(/^\+/, '+').replace(/^-/, '-');
      var catName = isTransfer ? _categoryDisplayName(TRANSFER_CATEGORY.id, 'expense')
        : (legacyLeg ? _legacyLegLabel(tx) : _categoryDisplayName(tx.category, tx.type));
      var descShown = tx.desc || (isTransfer ? _transferRouteText(tx) : '');
      var sourceBadge = '';
      if (isTransfer) {
        sourceBadge = '<span class="hub-cf-transfer-route" title="' + _escHtml(_transferRouteText(tx)) + '">' +
          _walletIcon(tx.from) + ' → ' + _walletIcon(tx.to) + '</span>';
      } else if (tx.source === 'bank') {
        sourceBadge = '<span class="hub-cf-source-badge hub-cf-source-badge--bank" title="' + _escHtml(_t('sourceBank')) + '">🏦</span>';
      } else if (tx.source === 'cash') {
        sourceBadge = '<span class="hub-cf-source-badge hub-cf-source-badge--cash" title="' + _escHtml(_t('sourceCash')) + '">💵</span>';
      } else if (tx.source === 'savings') {
        sourceBadge = '<span class="hub-cf-source-badge hub-cf-source-badge--savings" title="' + _escHtml(_t('sourceSavings')) + '">🐷</span>';
      } else {
        sourceBadge = '<span class="hub-cf-source-badge hub-cf-source-badge--uncategorized" title="' + _escHtml(_t('sourceUncategorized')) + '">❓</span>';
      }

      html += '<tr class="' + rowClass + '" data-tx-id="' + tx.id + '">';
      html += '<td>' + _formatDate(tx.day, tx.month, tx.year) + '</td>';
      html += '<td title="' + _escapeAttr(descShown) + '">' + _escHtml(descShown || '—') + '</td>';
      html += '<td><span class="hub-cf-cat-chip">' + _escHtml(catName) + '</span> ' + sourceBadge + '</td>';
      html += '<td>' + amountFormatted + '</td>';
      html += '<td>';
      html += '<div class="hub-cf-tx-actions">';
      html += '<button class="hub-cf-edit-btn" data-tx-id="' + tx.id + '" title="' + _escHtml(_t('btnEditTx')) + '" aria-label="' + _escHtml(_t('btnEditTx')) + '">';
      html += '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
      html += '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>';
      html += '<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>';
      html += '</svg>';
      html += '</button>';
      html += '<button class="hub-cf-delete-btn" data-tx-id="' + tx.id + '" title="' + _escHtml(_t('btnDeleteTx')) + '" aria-label="' + _escHtml(_t('btnDeleteTx')) + '">✕</button>';
      html += '</div>';
      html += '</td>';
      html += '</tr>';
    });

    tbody.innerHTML = html;

    if (!tbody.dataset.editDelegationBound) {
      tbody.dataset.editDelegationBound = 'true';
      tbody.addEventListener('click', function (e) {
        var editBtn = e.target.closest('.hub-cf-edit-btn');
        if (!editBtn) return;
        e.stopPropagation();
        var txId = editBtn.getAttribute('data-tx-id');
        if (txId) _openEditTransactionModal(txId);
      });
    }

    tbody.querySelectorAll('.hub-cf-delete-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var txId = this.getAttribute('data-tx-id');
        if (txId) _deleteTransaction(txId);
      });
    });
  }

  // ==== BUDGET-ENGINE-BEGIN ================================================
  // ══════════════════════════════════════════════════════════════
  // BUDGET ENGINE & BUDGET STUDIO — ngân sách theo tháng (budgetPlans)
  // ══════════════════════════════════════════════════════════════
  // Dữ liệu: _cashFlowMeta.budgetPlans = { "YYYY-MM": { catId: { limit, kind } } }
  // Hạn mức của một tháng = chính tháng đó → tháng gần nhất trước đó có kế hoạch
  // → `budgets` cũ (legacy, vẫn đọc được). Mỗi tháng bắt đầu lại từ đầu: không cộng dồn phần dư.

  var BUDGET_KINDS = { fixed: {}, flex: {}, goal: {} };
  function _bt(key, vars) {
    var out = _t(key);
    if (vars) Object.keys(vars).forEach(function (k) { out = out.split('{' + k + '}').join(vars[k]); });
    return out;
  }
  function _bgKindLabel(k) { return _t('bsKind_' + k); }
  function _bgKindHint(k) { return _t('bsKindHint_' + k); }

  function _bgMonthKey(y, m) { return y + '-' + String(m).padStart(2, '0'); }
  function _bgMonthLabel(y, m) { return _bt('bsMonth', { m: m, y: y }); }
  function _bgIsKind(k) { return Object.prototype.hasOwnProperty.call(BUDGET_KINDS, k); }
  function _bgDefaultKind(catId) { return catId === 'nha-o' ? 'fixed' : 'flex'; }
  function _bgRound10k(n) {
    n = Number(n) || 0;
    if (n <= 0) return 0;
    return Math.max(10000, Math.round(n / 10000) * 10000);
  }

  /** Kế hoạch ngân sách hiệu lực của tháng (y, m) → { items: {catId:{limit,kind}}, source, from } */
  function _bgResolvePlan(y, m) {
    var plans = (_cashFlowMeta && _cashFlowMeta.budgetPlans) || {};
    var key = _bgMonthKey(y, m);
    var srcKey = null;
    if (Object.prototype.hasOwnProperty.call(plans, key)) {
      srcKey = key;
    } else {
      Object.keys(plans).forEach(function (k) {
        if (k < key && (srcKey === null || k > srcKey)) srcKey = k;
      });
    }
    var items = {};
    if (srcKey !== null) {
      var src = plans[srcKey] || {};
      Object.keys(src).forEach(function (id) {
        var e = src[id] || {};
        var lim = Number(e.limit) || 0;
        if (lim > 0) items[id] = { limit: lim, kind: _bgIsKind(e.kind) ? e.kind : _bgDefaultKind(id) };
      });
      return { items: items, source: srcKey === key ? 'own' : 'inherited', from: srcKey };
    }
    var legacy = (_cashFlowMeta && _cashFlowMeta.budgets) || {};
    Object.keys(legacy).forEach(function (id) {
      var lim = Number(legacy[id]) || 0;
      if (lim > 0) items[id] = { limit: lim, kind: _bgDefaultKind(id) };
    });
    return { items: items, source: Object.keys(items).length ? 'legacy' : 'none', from: null };
  }

  /** { catId: limit } của tháng — dùng cho AI, xuất Excel… */
  function _getBudgetLimits(y, m) {
    var items = _bgResolvePlan(y, m).items, out = {};
    Object.keys(items).forEach(function (id) { out[id] = items[id].limit; });
    return out;
  }

  function _bgPersist() {
    if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
      HubDB.saveCashFlowMeta(_cashFlowMeta).catch(function (_) {});
    }
  }

  /** Ghi hạn mức một hạng mục cho tháng (y, m). limit <= 0 → xóa. Tháng được "đóng băng" thành kế hoạch riêng. */
  function _bgSetEntry(y, m, catId, limit, kind) {
    if (!_cashFlowMeta.budgetPlans) _cashFlowMeta.budgetPlans = {};
    var cur = _bgResolvePlan(y, m).items, next = {};
    Object.keys(cur).forEach(function (id) { next[id] = { limit: cur[id].limit, kind: cur[id].kind }; });
    if (limit > 0) next[catId] = { limit: Math.round(limit), kind: _bgIsKind(kind) ? kind : _bgDefaultKind(catId) };
    else delete next[catId];
    _cashFlowMeta.budgetPlans[_bgMonthKey(y, m)] = next;
    _bgPersist();
  }

  /** "1.4m", "1,4tr", "500k", "1.500.000" → số nguyên VND (NaN nếu không hiểu) */
  function _bgParseAmount(raw) {
    var s = String(raw == null ? '' : raw).toLowerCase().replace(/\s+/g, '').replace(/₫|đ|vnđ|vnd/g, '');
    if (!s) return NaN;
    var mult = 1;
    var mm = /(triệu|trieu|nghìn|nghin|ngàn|ngan|tỷ|ty|tr|b|m|k|n)$/.exec(s);
    if (mm) {
      var u = mm[1];
      if (u === 'tỷ' || u === 'ty' || u === 'b') mult = 1e9;
      else if (u === 'tr' || u === 'triệu' || u === 'trieu' || u === 'm') mult = 1e6;
      else mult = 1e3;
      s = s.slice(0, mm.index);
    }
    if (!s) return NaN;
    var val;
    if (mult > 1) {
      if (!/^\d+([.,]\d+)?$/.test(s)) return NaN;
      val = parseFloat(s.replace(',', '.')) * mult;
    } else if (/^\d+$/.test(s)) {
      val = parseInt(s, 10);
    } else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) {
      val = parseInt(s.replace(/[.,]/g, ''), 10);
    } else {
      return NaN;
    }
    return isFinite(val) ? Math.round(val) : NaN;
  }

  /** Cùng quy tắc với thẻ tổng kết: chuyển tiết kiệm & thu hồi nợ không phải thu/chi thật */
  function _bgClassifyTx(tx) {
    if (tx.type === 'transfer') return 'transfer';
    var isSavings = tx.source === 'savings' || tx.category === 'tiet-kiem' ||
      tx.category === 'Tiết kiệm' || tx.category === '🐷 Tiết kiệm';
    var isDebtRecovery = tx.type === 'income' && (tx.category === 'thu-no' || tx.category === 'Thu nợ');
    if (isSavings || isDebtRecovery || _isLoanOut(tx)) return 'transfer';
    return tx.type === 'income' ? 'income' : 'expense';
  }

  /** Chi thật của một hạng mục trong tháng (y, m) */
  function _bgCatSpend(catId, y, m) {
    var sum = 0;
    _getMonthTransactions(y, m).forEach(function (tx) {
      if (tx.category === catId && _bgClassifyTx(tx) === 'expense') sum += (Number(tx.amount) || 0);
    });
    return sum;
  }

  /** Chuỗi chi 6 tháng gần nhất (cũ → mới) của hạng mục, kết thúc ở (y, m) */
  function _bgCatSeries(catId, y, m, n) {
    var out = [];
    for (var k = n - 1; k >= 0; k--) {
      var s = _aiShiftMonth({ year: y, month: m }, -k);
      out.push({ y: s.year, m: s.month, amt: _bgCatSpend(catId, s.year, s.month) });
    }
    return out;
  }

  /** Nhịp thời gian của tháng đang xem */
  function _bgTiming(y, m) {
    var now = new Date();
    var nowIdx = now.getFullYear() * 12 + now.getMonth();
    var viewIdx = y * 12 + (m - 1);
    var daysInMonth = new Date(y, m, 0).getDate();
    var isCurrent = viewIdx === nowIdx;
    var isFuture = viewIdx > nowIdx;
    var daysElapsed = isCurrent ? now.getDate() : (isFuture ? 0 : daysInMonth);
    return {
      isCurrent: isCurrent, isFuture: isFuture, daysInMonth: daysInMonth, daysElapsed: daysElapsed,
      remainingDays: isCurrent ? (daysInMonth - now.getDate() + 1) : 0,
      timePct: daysInMonth > 0 ? (daysElapsed / daysInMonth) * 100 : 0
    };
  }

  /** Đánh giá một hạng mục có ngân sách → { status, used, note } */
  function _bgAssess(amt, entry, t) {
    var F = function (n) { return _formatVND(Math.round(n)); };
    var limit = entry.limit, kind = entry.kind;
    var used = limit > 0 ? (amt / limit) * 100 : 0;
    var left = limit - amt;
    var status = 'ok', note = '';

    if (kind === 'goal') {
      status = used >= 100 ? 'done' : 'goal';
      note = used >= 100
        ? _bt('bsNoteGoalDone') + (amt > limit ? _bt('bsNoteGoalOver', { v: F(amt - limit) }) : '')
        : _bt('bsNoteGoalLeft', { v: F(left) });
    } else if (used > 100) {
      status = 'over';
      note = _bt('bsNoteOver', { v: F(amt - limit) });
    } else if (kind === 'fixed') {
      status = 'ok';
      note = amt >= limit * 0.999 ? _bt('bsNoteFixedPaid')
        : (amt > 0 ? _bt('bsNoteFixedLeft', { v: F(left) }) : _bt('bsNoteFixedUnpaid'));
    } else if (t.isCurrent) {
      var ahead = used - t.timePct;
      status = (used >= 85 || ahead > 10) ? 'watch' : 'ok';
      if (amt <= 0) {
        note = _bt('bsNoteNoSpend', { v: F(limit / t.remainingDays) });
      } else {
        var burn = amt / t.daysElapsed;
        var projected = amt + burn * (t.daysInMonth - t.daysElapsed);
        if (projected > limit) {
          var hitDay = Math.min(t.daysInMonth, t.daysElapsed + Math.floor((limit - amt) / burn));
          status = 'watch';
          note = _bt('bsNoteHit', { d: hitDay, v: F(left / t.remainingDays) });
        } else {
          note = _bt('bsNoteProj', { p: F(projected), l: F(left), v: F(left / t.remainingDays) });
        }
      }
    } else {
      status = used >= 85 ? 'watch' : 'ok';
      note = t.isFuture ? _bt('bsNoteFuture') : _bt('bsNoteSurplus', { v: F(left) });
    }
    return { status: status, used: used, note: note };
  }

  // ── Budget Studio (drawer) ─────────────────────────────────────
  var _bsState = null; // { catId, y, m, kind, hadEntry, removeArmed }

  function _bgSparkSVG(series, limit) {
    var W = 280, H = 72, padT = 8, padB = 16, n = series.length, bw = 28;
    var gap = (W - n * bw) / (n + 1);
    var chartH = H - padT - padB;
    var max = series.reduce(function (a, p) { return Math.max(a, p.amt); }, Math.max(limit || 0, 1));
    var bars = '', labels = '';
    series.forEach(function (p, i) {
      var h = p.amt > 0 ? Math.max(2, (p.amt / max) * chartH) : 0;
      var x = gap + i * (bw + gap);
      var y = padT + chartH - h;
      var cur = i === n - 1;
      bars += '<rect class="hub-cf-bs-bar' + (cur ? ' is-cur' : '') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) +
        '" width="' + bw + '" height="' + h.toFixed(1) + '" rx="3"><title>' + _escHtml(_bgMonthLabel(p.y, p.m)) + ': ' + _escHtml(_formatVNFull(p.amt)) + '</title></rect>';
      labels += '<text class="hub-cf-bs-barlab' + (cur ? ' is-cur' : '') + '" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle">T' + p.m + '</text>';
    });
    var line = '';
    if (limit > 0) {
      var ly = padT + chartH - (limit / max) * chartH;
      line = '<line class="hub-cf-bs-limitline" x1="0" x2="' + W + '" y1="' + ly.toFixed(1) + '" y2="' + ly.toFixed(1) + '"/>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + _escHtml(_t('bsSparkAria')) + '">' +
      bars + line + labels + '</svg>';
  }

  function _bgStudioInputValue() {
    var el = document.getElementById('hub-cf-bs-limit');
    return el ? _bgParseAmount(el.value) : NaN;
  }

  /** Vẽ lại phần thay đổi theo hạng mục / số đang nhập: thống kê, sparkline, nút nhanh, mô tả loại */
  function _bgRefreshStudio() {
    var s = _bsState;
    if (!s) return;
    var dyn = document.getElementById('hub-cf-bs-dyn');
    if (!dyn) return;
    var val = _bgStudioInputValue();
    var series = s.catId ? _bgCatSeries(s.catId, s.y, s.m, 6) : [];
    var cur = series.length ? series[series.length - 1].amt : 0;
    var prev = series.length > 1 ? series[series.length - 2].amt : 0;
    var avg3 = series.length >= 4 ? (series[1].amt + series[2].amt + series[3].amt + 0) / 3 : 0;
    // series[0..4] là 5 tháng trước tháng đang xem; ba tháng liền trước = series[n-4..n-2]
    var n = series.length;
    avg3 = n >= 4 ? (series[n - 2].amt + series[n - 3].amt + series[n - 4].amt) / 3 : 0;
    s.avg3 = avg3;
    var prevMonth = _aiShiftMonth({ year: s.y, month: s.m }, -1);
    var prevPlan = _bgResolvePlan(prevMonth.year, prevMonth.month).items;
    s.prevLimit = s.catId && prevPlan[s.catId] ? prevPlan[s.catId].limit : 0;

    dyn.innerHTML =
      '<div class="hub-cf-bs-stats">' +
        '<div><span>' + _escHtml(_t('bsStatCur')) + '</span><strong>' + _formatVNFull(cur) + '</strong></div>' +
        '<div><span>' + _escHtml(_t('bsStatAvg')) + '</span><strong>' + _formatVNFull(avg3) + '</strong></div>' +
        '<div><span>' + _escHtml(_t('bsStatPrev')) + '</span><strong>' + _formatVNFull(prev) + '</strong></div>' +
      '</div>' +
      '<div class="hub-cf-bs-spark">' + (s.catId ? _bgSparkSVG(series, isNaN(val) ? 0 : val) : '') + '</div>' +
      '<div class="hub-cf-bs-sparkcap">' + _escHtml(_t('bsSparkCap')) + (!isNaN(val) && val > 0 ? _escHtml(_t('bsSparkLimit')) : '') + '</div>';

    var q = function (id) { return document.querySelector('#hub-cf-bs-quick [data-q="' + id + '"]'); };
    var set = function (id, enabled) { var b = q(id); if (b) b.disabled = !enabled; };
    set('avg3', !!s.catId && avg3 > 0);
    set('prev', !!s.catId && s.prevLimit > 0);
    set('up', !isNaN(val) && val > 0);
    set('down', !isNaN(val) && val > 0);

    var hint = document.getElementById('hub-cf-bs-kinddesc');
    if (hint) hint.textContent = _bgKindHint(s.kind);
    document.querySelectorAll('#hub-cf-bs-kinds [data-kind]').forEach(function (b) {
      var on = b.getAttribute('data-kind') === s.kind;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });

    var pv = document.getElementById('hub-cf-bs-preview');
    var inp = document.getElementById('hub-cf-bs-limit');
    if (pv && inp) {
      var raw = inp.value.trim();
      pv.classList.remove('is-error');
      if (!raw) {
        pv.textContent = _t('bsHintType');
      } else if (isNaN(val) || val <= 0) {
        pv.classList.add('is-error');
        pv.textContent = _t('bsHintBad');
      } else {
        var pct = val > 0 ? Math.round((cur / val) * 100) : 0;
        pv.textContent = '= ' + _formatVNFull(val) + (s.catId ? _bt('bsPreviewUsed', { p: pct }) : '');
      }
    }
  }

  function _bgStudioTitle() {
    var s = _bsState;
    return s && s.catId ? _categoryDisplayName(s.catId, 'expense') : _t('bsAddTitle');
  }

  function _closeBudgetStudio() {
    var el = document.getElementById('hub-cf-bs-overlay');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    if (_bsState && _bsState.opener && typeof _bsState.opener.focus === 'function') {
      try { _bsState.opener.focus(); } catch (_) {}
    }
    _bsState = null;
  }

  function _bgCommitStudio() {
    var s = _bsState;
    if (!s) return;
    if (!s.catId) { _showToast(_t('bsPickCat')); return; }
    var val = _bgStudioInputValue();
    if (isNaN(val) || val <= 0 || val > 1e11) {
      var pv = document.getElementById('hub-cf-bs-preview');
      if (pv) { pv.classList.add('is-error'); pv.textContent = _t('bsInvalid'); }
      var inp = document.getElementById('hub-cf-bs-limit');
      if (inp) inp.focus();
      return;
    }
    var name = _bgStudioTitle();
    _bgSetEntry(s.y, s.m, s.catId, val, s.kind);
    _closeBudgetStudio();
    _renderCategoryBreakdown();
    _showToast(_bt('bsSaved', { n: name, v: _formatVNFull(val) }));
  }

  function _bgRemoveStudio() {
    var s = _bsState;
    if (!s || !s.catId) return;
    var btn = document.getElementById('hub-cf-bs-remove');
    if (!s.removeArmed) {
      s.removeArmed = true;
      if (btn) btn.textContent = _t('bsRemoveConfirm');
      setTimeout(function () {
        if (_bsState === s) { s.removeArmed = false; var b = document.getElementById('hub-cf-bs-remove'); if (b) b.textContent = _t('bsRemove'); }
      }, 3000);
      return;
    }
    var name = _bgStudioTitle();
    _bgSetEntry(s.y, s.m, s.catId, 0, s.kind);
    _closeBudgetStudio();
    _renderCategoryBreakdown();
    _showToast(_bt('bsRemoved', { n: name, m: _bgMonthLabel(s.y, s.m).toLowerCase() }));
  }

  function _openBudgetStudio(catId) {
    if (!_container) return;
    var opener = document.activeElement;
    _closeBudgetStudio();
    var ym = _currentMonth || _currentYearMonth();
    var plan = _bgResolvePlan(ym.year, ym.month);
    var entry = catId ? plan.items[catId] : null;
    _bsState = {
      catId: catId || null, y: ym.year, m: ym.month,
      kind: entry ? entry.kind : _bgDefaultKind(catId), hadEntry: !!entry, removeArmed: false, opener: opener
    };

    var catField = '';
    if (!catId) {
      var opts = EXPENSE_CATEGORIES.filter(function (c) { return c.id !== 'tiet-kiem' && !plan.items[c.id]; })
        .map(function (c) { return '<option value="' + _escHtml(c.id) + '">' + _escHtml(_categoryDisplayName(c.id, 'expense')) + '</option>'; }).join('');
      catField =
        '<div class="hub-cf-form-group">' +
          '<label class="hub-cf-form-label" for="hub-cf-bs-cat">' + _escHtml(_t('bsCategory')) + '</label>' +
          '<select id="hub-cf-bs-cat" class="hub-cf-form-input"><option value="">' + _escHtml(_t('bsChoose')) + '</option>' + opts + '</select>' +
        '</div>';
    }

    var kinds = Object.keys(BUDGET_KINDS).map(function (k) {
      return '<button type="button" role="radio" class="hub-cf-bs-kind" data-kind="' + k + '" aria-checked="false">' + _bgKindLabel(k) + '</button>';
    }).join('');

    var overlay = document.createElement('div');
    overlay.className = 'hub-cf-bs-overlay';
    overlay.id = 'hub-cf-bs-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'hub-cf-bs-title');
    overlay.innerHTML =
      '<div class="hub-cf-bs-backdrop" data-bs="close"></div>' +
      '<aside class="hub-cf-bs-panel" tabindex="-1">' +
        '<header class="hub-cf-bs-head">' +
          '<div class="hub-cf-bs-headtext">' +
            '<span class="hub-cf-bs-kicker">' + _escHtml(_t('bsKicker')) + '</span>' +
            '<h3 class="hub-cf-bs-title" id="hub-cf-bs-title">' + _escHtml(_bgStudioTitle()) + '</h3>' +
            '<span class="hub-cf-bs-sub">' + _bgMonthLabel(ym.year, ym.month) + '</span>' +
          '</div>' +
          '<button type="button" class="hub-cf-modal-close" data-bs="close" aria-label="' + _escHtml(_t('bsClose')) + '">✕</button>' +
        '</header>' +
        '<div class="hub-cf-bs-body">' +
          catField +
          '<div class="hub-cf-form-group">' +
            '<label class="hub-cf-form-label" for="hub-cf-bs-limit">' + _escHtml(_t('bsLimitLabel')) + '</label>' +
            '<input type="text" id="hub-cf-bs-limit" class="hub-cf-form-input hub-cf-bs-limit" autocomplete="off" spellcheck="false" placeholder="0 ₫" value="' + (entry ? String(entry.limit).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '') + '" />' +
            '<div class="hub-cf-bs-preview" id="hub-cf-bs-preview" aria-live="polite"></div>' +
          '</div>' +
          '<div class="hub-cf-bs-quick" id="hub-cf-bs-quick">' +
            '<button type="button" class="hub-cf-bs-chip" data-q="avg3">' + _escHtml(_t('bsQAvg')) + '</button>' +
            '<button type="button" class="hub-cf-bs-chip" data-q="prev">' + _escHtml(_t('bsQPrev')) + '</button>' +
            '<button type="button" class="hub-cf-bs-chip" data-q="up">+10%</button>' +
            '<button type="button" class="hub-cf-bs-chip" data-q="down">−10%</button>' +
          '</div>' +
          '<div class="hub-cf-form-group">' +
            '<span class="hub-cf-form-label" id="hub-cf-bs-kindlabel">' + _escHtml(_t('bsKindLabel')) + '</span>' +
            '<div class="hub-cf-bs-kinds" id="hub-cf-bs-kinds" role="radiogroup" aria-labelledby="hub-cf-bs-kindlabel">' + kinds + '</div>' +
            '<div class="hub-cf-bs-kinddesc" id="hub-cf-bs-kinddesc"></div>' +
          '</div>' +
          '<div class="hub-cf-bs-dyn" id="hub-cf-bs-dyn"></div>' +
          '<p class="hub-cf-bs-foot-note">' + _escHtml(_bt('bsFootNote', { m: _bgMonthLabel(ym.year, ym.month).toLowerCase() })) + '</p>' +
        '</div>' +
        '<footer class="hub-cf-bs-foot">' +
          (entry ? '<button type="button" class="hub-cf-bs-remove" id="hub-cf-bs-remove">' + _escHtml(_t('bsRemove')) + '</button>' : '<span></span>') +
          '<div class="hub-cf-bs-actions">' +
            '<button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--cancel" data-bs="close">' + _escHtml(_t('btnCancel')) + '</button>' +
            '<button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--save" id="hub-cf-bs-save">' + _escHtml(_t('btnSave')) + '</button>' +
          '</div>' +
        '</footer>' +
      '</aside>';
    _container.appendChild(overlay);

    var input = overlay.querySelector('#hub-cf-bs-limit');

    overlay.addEventListener('click', function (e) {
      var closer = e.target.closest('[data-bs="close"]');
      if (closer) { _closeBudgetStudio(); return; }
      if (e.target.closest('#hub-cf-bs-save')) { _bgCommitStudio(); return; }
      if (e.target.closest('#hub-cf-bs-remove')) { _bgRemoveStudio(); return; }
      var kindBtn = e.target.closest('[data-kind]');
      if (kindBtn && _bsState) { _bsState.kind = kindBtn.getAttribute('data-kind'); _bgRefreshStudio(); return; }
      var chip = e.target.closest('[data-q]');
      if (chip && !chip.disabled && _bsState) {
        var cur = _bgStudioInputValue();
        var next = NaN;
        switch (chip.getAttribute('data-q')) {
          case 'avg3': next = _bgRound10k(_bsState.avg3); break;
          case 'prev': next = _bsState.prevLimit; break;
          case 'up':   next = _bgRound10k(cur * 1.1); break;
          case 'down': next = _bgRound10k(cur * 0.9); break;
        }
        if (!isNaN(next) && next > 0) {
          input.value = String(next).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
          _bgRefreshStudio();
          input.focus();
        }
      }
    });

    input.addEventListener('input', function () {
      var v = input.value;
      var digits = v.replace(/\D/g, '');
      if (/^[\d.]+$/.test(v) && digits && (v.indexOf('.') < 0 || digits.length >= 4)) {
        input.value = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      }
      _bgRefreshStudio();
    });

    var catSel = overlay.querySelector('#hub-cf-bs-cat');
    if (catSel) {
      catSel.addEventListener('change', function () {
        if (!_bsState) return;
        _bsState.catId = catSel.value || null;
        _bsState.kind = _bgDefaultKind(_bsState.catId);
        var t = document.getElementById('hub-cf-bs-title');
        if (t) t.textContent = _bgStudioTitle();
        _bgRefreshStudio();
      });
    }

    // Enter = Lưu; Tab xoay vòng trong bảng
    overlay.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'hub-cf-bs-limit') {
        e.preventDefault();
        _bgCommitStudio();
      } else if (e.key === 'Tab') {
        var f = Array.prototype.filter.call(overlay.querySelectorAll('button, input, select'), function (el) { return !el.disabled && el.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    _bgRefreshStudio();
    requestAnimationFrame(function () { overlay.classList.add('is-open'); });
    setTimeout(function () {
      var focusEl = catSel || input;
      if (focusEl) { focusEl.focus(); if (!catSel && input.select) input.select(); }
    }, 60);
  }

  // ── Category Breakdown ─────────────────────────────────────────
  function _renderCategoryBreakdown() {
    var container = _qs('#hub-cf-breakdown-content');
    if (!container) return;

    var ym = _currentMonth || _currentYearMonth();
    var txs = _getMonthTransactions(ym.year, ym.month);

    // ── Phân loại theo cùng quy tắc với thẻ tổng kết ──
    var incomeByCat = {}, expenseByCat = {}, transferByKey = {};
    var totalIncome = 0, totalExpense = 0;
    txs.forEach(function (tx) {
      var amt = Number(tx.amount) || 0;
      var cat = tx.category || 'unknown';
      var kind = _bgClassifyTx(tx);
      if (kind === 'income') { incomeByCat[cat] = (incomeByCat[cat] || 0) + amt; totalIncome += amt; }
      else if (kind === 'expense') { expenseByCat[cat] = (expenseByCat[cat] || 0) + amt; totalExpense += amt; }
      else {
        var key = tx.type + '|' + cat;
        if (!transferByKey[key]) transferByKey[key] = { type: tx.type, cat: cat, amt: 0 };
        transferByKey[key].amt += amt;
      }
    });

    _getMonthTransfers(ym.year, ym.month).forEach(function (tx) {
      var key = 'transfer|' + tx.from + '>' + tx.to;
      if (!transferByKey[key]) transferByKey[key] = { type: 'transfer', from: tx.from, to: tx.to, amt: 0 };
      transferByKey[key].amt += Number(tx.amount) || 0;
    });

    var plan = _bgResolvePlan(ym.year, ym.month).items;
    var t = _bgTiming(ym.year, ym.month);

    // Hạng mục chi = có phát sinh + có ngân sách (kể cả chưa chi đồng nào)
    var expenseIds = Object.keys(expenseByCat);
    Object.keys(plan).forEach(function (id) { if (expenseIds.indexOf(id) < 0) expenseIds.push(id); });
    var expenseSorted = expenseIds.map(function (id) { return { id: id, amt: expenseByCat[id] || 0 }; })
      .sort(function (a, b) {
        if (b.amt !== a.amt) return b.amt - a.amt;
        return ((plan[b.id] && plan[b.id].limit) || 0) - ((plan[a.id] && plan[a.id].limit) || 0);
      });
    var incomeSorted = Object.keys(incomeByCat).map(function (id) { return { id: id, amt: incomeByCat[id] }; })
      .sort(function (a, b) { return b.amt - a.amt; });

    var html = '';

    // ── INCOME ──
    if (incomeSorted.length > 0) {
      html += '<p class="hub-cf-breakdown-section-label">' + _t('breakdownIncome') + '</p>';
      incomeSorted.forEach(function (entry) {
        var name = _categoryDisplayName(entry.id, 'income');
        var pct = totalIncome > 0 ? Math.round((entry.amt / totalIncome) * 100) : 0;
        html += '<div class="hub-cf-breakdown-item">' +
                  '<span class="hub-cf-breakdown-name">' + _escHtml(name) + '</span>' +
                  '<span class="hub-cf-breakdown-amt hub-cf-breakdown-amt--income">' + _formatVND(entry.amt) + ' (' + pct + '%)</span>' +
                '</div>' +
                '<div class="hub-cf-breakdown-bar-track"><div class="hub-cf-breakdown-bar-fill hub-cf-breakdown-bar-fill--income" style="width:' + pct + '%"></div></div>';
      });
    }

    // ── EXPENSE ──
    if (expenseSorted.length > 0) {
      html += '<p class="hub-cf-breakdown-section-label"' + (incomeSorted.length > 0 ? ' style="margin-top:2px;"' : '') + '>' + _t('breakdownExpense') + '</p>';

      // Tổng quan ngân sách (chỉ tính khoản Cố định + Linh hoạt; khoản Mục tiêu không phải trần chi)
      var capLimit = 0, capSpent = 0, flexLimit = 0, flexSpent = 0;
      Object.keys(plan).forEach(function (id) {
        var e = plan[id], spent = expenseByCat[id] || 0;
        if (e.kind === 'goal') return;
        capLimit += e.limit; capSpent += spent;
        if (e.kind === 'flex') { flexLimit += e.limit; flexSpent += spent; }
      });
      if (capLimit > 0) {
        var capPct = (capSpent / capLimit) * 100;
        var flexAhead = flexLimit > 0 ? (flexSpent / flexLimit) * 100 - t.timePct : 0;
        var ovStatus = capPct > 100 ? 'over' : ((capPct >= 85 || (t.isCurrent && flexAhead > 10)) ? 'watch' : 'safe');
        var capLeft = capLimit - capSpent;
        var sub = (t.isCurrent ? _bt('bsDayOf', { d: t.daysElapsed, n: t.daysInMonth }) : '') +
          (capLeft >= 0 ? _bt('bsLeft', { v: _formatVND(capLeft) }) : _bt('bsOverBy', { v: _formatVND(-capLeft) }));
        html += '<div class="hub-cf-budget-overview is-' + ovStatus + '">' +
                  '<div class="hub-cf-budget-overview-main">' +
                    '<span class="hub-cf-budget-kicker">' + _escHtml(_bt('bsOverviewKicker', { m: _bgMonthLabel(ym.year, ym.month).toLowerCase() })) + '</span>' +
                    '<strong>' + _formatVND(capSpent) + ' / ' + _formatVND(capLimit) + '</strong>' +
                    '<span class="hub-cf-budget-subline">' + _escHtml(sub) + '</span>' +
                  '</div>' +
                  '<div class="hub-cf-budget-meter"><span style="width:' + Math.min(100, Math.round(capPct)) + '%"></span></div>' +
                '</div>';
      }

      expenseSorted.forEach(function (entry) {
        var name = _categoryDisplayName(entry.id, 'expense');
        var amt = entry.amt;
        var budget = plan[entry.id];
        var btnHtml = '<button type="button" class="hub-cf-cat-budget-btn" data-cat-id="' + _escHtml(entry.id) + '" title="' + _escHtml(_t('editBudgetTitle')) + '" aria-label="' + _escHtml(_bt('bsSetFor', { n: name })) + '">✏️</button>';

        if (!budget) {
          // Chưa có ngân sách → tỷ trọng trong tổng chi
          var pct = totalExpense > 0 ? Math.round((amt / totalExpense) * 100) : 0;
          html += '<div class="hub-cf-breakdown-item">' +
                    '<span class="hub-cf-breakdown-name">' + _escHtml(name) + btnHtml + '</span>' +
                    '<span class="hub-cf-breakdown-amt hub-cf-breakdown-amt--expense">' + _formatVND(amt) + ' (' + pct + '%)</span>' +
                  '</div>' +
                  '<div class="hub-cf-breakdown-bar-track"><div class="hub-cf-breakdown-bar-fill hub-cf-breakdown-bar-fill--expense" style="width:' + Math.min(pct, 100) + '%"></div></div>';
          return;
        }

        var a = _bgAssess(amt, budget, t);
        var fillW = Math.min(a.used, 100);
        if (amt > 0 && fillW < 1.5) fillW = 1.5;
        var tick = (budget.kind === 'flex' && t.isCurrent)
          ? '<span class="hub-cf-bs-tick" style="left:' + t.timePct.toFixed(1) + '%" title="' + _escHtml(_bt('bsToday', { d: t.daysElapsed, n: t.daysInMonth })) + '"></span>' : '';
        html += '<div class="hub-cf-bs-row is-' + a.status + '">' +
                  '<div class="hub-cf-breakdown-item">' +
                    '<span class="hub-cf-breakdown-name">' + _escHtml(name) + btnHtml +
                      '<span class="hub-cf-bs-kindtag">' + _bgKindLabel(budget.kind) + '</span></span>' +
                    '<span class="hub-cf-breakdown-amt' + (a.status === 'over' ? ' hub-cf-budget-over' : '') + '">' +
                      _formatVND(amt) + ' / ' + _formatVND(budget.limit) + ' (' + Math.round(a.used) + '%)</span>' +
                  '</div>' +
                  '<div class="hub-cf-bs-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(Math.min(a.used, 100)) + '">' +
                    '<div class="hub-cf-bs-fill" style="width:' + fillW.toFixed(1) + '%"></div>' + tick +
                  '</div>' +
                  '<div class="hub-cf-bs-note">' + _escHtml(a.note) + '</div>' +
                '</div>';
      });

      html += '<button type="button" class="hub-cf-bs-add" data-bs-add="1">' + _escHtml(_t('bsAddBtn')) + '</button>';
    } else if (Object.keys(plan).length === 0) {
      // Chưa có chi tiêu và chưa có ngân sách: vẫn cho đặt ngân sách đầu tiên
      html += '<button type="button" class="hub-cf-bs-add" data-bs-add="1">' + _escHtml(_t('bsAddBtn')) + '</button>';
    }

    // ── Chuyển nội bộ: hiển thị nhưng không tính vào Thu/Chi ──
    var transfers = Object.keys(transferByKey).map(function (k) { return transferByKey[k]; })
      .sort(function (a, b) { return b.amt - a.amt; });
    if (transfers.length > 0) {
      html += '<p class="hub-cf-breakdown-section-label hub-cf-bs-xfer-label" style="margin-top:14px;" title="' + _escHtml(_t('bsXferTip')) + '">' + _escHtml(_t('bsXferLabel')) + '</p>';
      transfers.forEach(function (x) {
        var isT = x.type === 'transfer';
        var name = isT ? _transferRouteLabel(x.from, x.to) : _categoryDisplayName(x.cat, x.type === 'income' ? 'income' : 'expense');
        html += '<div class="hub-cf-breakdown-item hub-cf-bs-xfer">' +
                  '<span class="hub-cf-breakdown-name">' + _escHtml(name) + '</span>' +
                  '<span class="hub-cf-breakdown-amt">' + (isT ? '' : (x.type === 'income' ? '+' : '−')) + _formatVND(x.amt) + '</span>' +
                '</div>';
      });
    }

    if (!html) {
      html = '<p style="color:var(--text-muted);font-size:0.74rem;text-align:center;padding:8px 0;">' + _t('noCategoryData') + '</p>';
    }

    container.innerHTML = html;

    // ── Event delegation (bind một lần) ──
    if (!container.dataset.budgetDelegationBound) {
      container.dataset.budgetDelegationBound = 'true';
      container.addEventListener('click', function (e) {
        var btn = e.target.closest('.hub-cf-cat-budget-btn');
        if (btn) {
          e.stopPropagation();
          _openBudgetStudio(btn.getAttribute('data-cat-id'));
          return;
        }
        if (e.target.closest('[data-bs-add]')) {
          e.stopPropagation();
          _openBudgetStudio(null);
        }
      });
    }
  }
  // ==== BUDGET-ENGINE-END ==================================================


  function _renderDebtSummaryCard() {
    var totalPending = _getTotalPendingDebt();
    return '<div class="hub-cf-card hub-cf-debt-summary-card">' +
      '<span class="hub-cf-card-label" data-i18n="debtSummaryTitle">' + _pd_t('debtSummaryTitle') + '</span>' +
      '<div class="hub-cf-card-value-row">' +
        '<span class="hub-cf-card-value hub-cf-card-value--debt" id="cf-debt-pending">' + _formatVNFull(totalPending) + '</span>' +
        '<span class="hub-cf-card-sub" data-i18n="totalPendingDebt">' + _pd_t('totalPendingDebt') + '</span>' +
      '</div>' +
    '</div>';
  }

  function _renderDebtRow(debt) {
    var status = _getDebtStatus(debt);
    var statusClass = _getStatusClass(status);
    var statusLabel = _getStatusLabel(status);
    var isOverdue = status === 'overdue';
    var amountFormatted = _formatVND(debt.amount);
    var dateBorrowed = _formatDateISOtoVN(debt.dateBorrowed);
    var expectedReturn = _formatDateISOtoVN(debt.expectedReturnDate);

    return '<tr class="hub-cf-debt-row' + (isOverdue ? ' hub-cf-debt-row--overdue' : '') + '" data-debt-id="' + debt.id + '">' +
      '<td title="' + _escHtml(debt.debtorName) + '">' + _escHtml(debt.debtorName) + '</td>' +
      '<td class="hub-cf-debt-amount">' + amountFormatted + '</td>' +
      '<td>' + dateBorrowed + '</td>' +
      '<td>' + expectedReturn + '</td>' +
      '<td><span class="hub-cf-debt-status ' + statusClass + '">' + statusLabel + '</span></td>' +
      '<td>' +
        '<div class="hub-cf-debt-actions">' +
          (status !== 'paid' ?
            '<button class="hub-cf-debt-btn hub-cf-debt-btn--paid" data-debt-id="' + debt.id + '" data-i18n="btnMarkPaid" title="' + _escHtml(_pd_t('btnMarkPaid')) + '">' + _pd_t('btnMarkPaid') + '</button>' : '') +
          '<button class="hub-cf-debt-edit-btn" data-debt-id="' + debt.id + '" title="' + _escHtml(_pd_t('btnEdit')) + '" aria-label="' + _escHtml(_pd_t('btnEdit')) + '">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>' +
          '<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>' +
          '</svg>' +
          '</button>' +
          '<button class="hub-cf-debt-btn hub-cf-debt-btn--delete" data-debt-id="' + debt.id + '" title="' + _escHtml(_pd_t('btnDelete')) + '">✕</button>' +
        '</div>' +
      '</td>' +
    '</tr>';
  }

  function _renderDebtHistoryItem(debt) {
    var amountFormatted = _formatVND(debt.amount);
    var dateBorrowed = _formatDateISOtoVN(debt.dateBorrowed);
    var paidAt = debt.paidAt ? new Date(debt.paidAt).toLocaleDateString(_getCFLang() === 'en' ? 'en-GB' : 'vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

    return '<div class="hub-cf-debt-history-item" data-debt-id="' + debt.id + '">' +
      '<div class="hub-cf-debt-history-main">' +
        '<span class="hub-cf-debt-history-debtor">' + _escHtml(debt.debtorName) + '</span>' +
        '<span class="hub-cf-debt-history-amount hub-cf-debt-history-amount--paid">' + amountFormatted + '</span>' +
      '</div>' +
      '<div class="hub-cf-debt-history-meta">' +
        '<span>' + _escHtml(_pd_t('metaBorrowed')) + dateBorrowed + '</span>' +
        '<span>' + _escHtml(_pd_t('metaPaid')) + paidAt + '</span>' +
        (debt.note ? '<span class="hub-cf-debt-history-note">' + _escHtml(debt.note) + '</span>' : '') +
      '</div>' +
    '</div>';
  }

  function _renderDebtHistoryModalItem(debt) {
    var amountFormatted = _formatVND(debt.amount);
    var dateBorrowed = _formatDateISOtoVN(debt.dateBorrowed);
    var paidAt = debt.paidAt ? new Date(debt.paidAt).toLocaleDateString(_getCFLang() === 'en' ? 'en-GB' : 'vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

    return '<div class="hub-cf-debt-history-modal-item" data-debt-id="' + debt.id + '">' +
      '<div class="hub-cf-debt-history-modal-main">' +
        '<div class="hub-cf-debt-history-modal-debtor">' + _escHtml(debt.debtorName) + '</div>' +
        '<div class="hub-cf-debt-history-modal-meta">' +
          '<span>' + _escHtml(_pd_t('metaBorrowed')) + dateBorrowed + '</span>' +
          '<span>' + _escHtml(_pd_t('metaPaid')) + paidAt + '</span>' +
          (debt.note ? '<span class="hub-cf-debt-history-note">' + _escHtml(debt.note) + '</span>' : '') +
        '</div>' +
      '</div>' +
      '<span class="hub-cf-debt-history-modal-amount">' + amountFormatted + '</span>' +
      '<button class="hub-cf-debt-btn hub-cf-debt-btn--delete" data-debt-id="' + debt.id + '" title="' + _escHtml(_pd_t('btnDelete')) + '">✕</button>' +
    '</div>';
  }

  function _refreshDebtHistoryModal() {
    var paidDebts = _getPaidDebts();
    var listEl = document.getElementById('hub-cf-debt-history-modal-list');
    var emptyEl = document.getElementById('hub-cf-debt-history-modal-empty');
    if (!listEl || !emptyEl) return;

    if (paidDebts.length === 0) {
      listEl.innerHTML = '';
      emptyEl.style.display = 'flex';
    } else {
      emptyEl.style.display = 'none';
      var html = '';
      paidDebts.forEach(function (debt) { html += _renderDebtHistoryModalItem(debt); });
      listEl.innerHTML = html;
    }
  }

  function _bindDebtHistoryModalDelegation() {
    var listEl = document.getElementById('hub-cf-debt-history-modal-list');
    if (!listEl || listEl.dataset.delegationBound === 'true') return;
    listEl.dataset.delegationBound = 'true';
    listEl.addEventListener('click', function (e) {
      var deleteBtn = e.target.closest('.hub-cf-debt-btn--delete');
      if (!deleteBtn) return;
      e.stopPropagation();
      var debtId = deleteBtn.getAttribute('data-debt-id');
      if (debtId) _deleteDebtFromHistory(debtId);
    });
  }

  function _openDebtHistoryModal() {
    var overlay = _qs('#hub-cf-debt-history-overlay');
    if (!overlay) return;
    _refreshDebtHistoryModal();
    overlay.style.display = 'flex';
  }

  function _closeDebtHistoryModal() {
    var overlay = _qs('#hub-cf-debt-history-overlay');
    if (overlay) overlay.style.display = 'none';
  }

  function _deleteDebtFromHistory(debtId) {
    _ensureDebtData();
    var debts = _data.debts;
    var debtIndex = debts.findIndex(function (d) { return d.id === debtId; });
    if (debtIndex === -1) return;

    var debt = debts[debtIndex];
    if (!confirm(_pd_t('confirmDelete').replace('{name}', debt.debtorName).replace('{amount}', _formatVND(debt.amount)))) {
      return;
    }

    debts.splice(debtIndex, 1);
    _debouncedPersist();
    _refreshDebtSummary();
    _refreshDebtLedger();
    _refreshDebtHistoryModal();
    _showToast(_pd_t('toastDebtDeleted').replace('{name}', debt.debtorName));
  }

  function _refreshDebtSummary() {
    var totalPending = _getTotalPendingDebt();
    _setTextById('cf-debt-pending', _formatVNFull(totalPending));
  }

  // ============================================================
  //   DEBT LEDGER v2 — danh sách mở rộng được (display-only)
  //   Dữ liệu và trạng thái vẫn do _getDebtStatus / _addDebt / _executeDebtRecovery quản lý.
  // ============================================================
  var _dlUI = { filter: 'all', q: '', sort: 'due', open: {} };
  var _dlUndo = null, _dlUndoTimer = null, _dlBound = false;

  function _dlToday() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function _dlDue(debt) { var d = new Date(String(debt.expectedReturnDate || '') + 'T00:00:00'); return isNaN(d.getTime()) ? null : d; }
  /** Số ngày từ hôm nay đến hạn trả (âm = quá hạn); null nếu không có ngày hợp lệ. */
  function _dlDaysTo(debt) { var d = _dlDue(debt); return d ? Math.round((d - _dlToday()) / 86400000) : null; }
  function _dlFmtTs(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  function _dlIsSoon(debt) { var n = _dlDaysTo(debt); return _getDebtStatus(debt) === 'pending' && n !== null && n >= 0 && n <= 7; }

  var _DL_ICONS = {
    alert: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
    clock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    chev:  '<svg class="dl-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>',
    edit:  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>',
    trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m-9 0l1 14h8l1-14"/></svg>'
  };

  /** Tone + chip text của một khoản nợ. */
  function _dlStatusInfo(debt) {
    var st = _getDebtStatus(debt), n = _dlDaysTo(debt);
    if (st === 'paid') return { tone: 'good', icon: _DL_ICONS.check, text: _pd_t('dlPaidOn').replace('{d}', _dlFmtTs(debt.paidAt)) };
    if (n === null) return { tone: 'neutral', icon: _DL_ICONS.clock, text: '—' };
    if (st === 'overdue') return { tone: 'bad', icon: _DL_ICONS.alert, text: _pd_t('dlOverdueDays').replace('{n}', Math.abs(n)) };
    if (n === 0) return { tone: 'warn', icon: _DL_ICONS.clock, text: _pd_t('dlDueToday') };
    return { tone: n <= 7 ? 'warn' : 'neutral', icon: _DL_ICONS.clock, text: _pd_t('dlDueIn').replace('{n}', n) };
  }

  /** % thời gian đã trôi qua giữa ngày mượn và hạn trả (0–100). */
  function _dlProgress(debt) {
    if (_getDebtStatus(debt) === 'paid') return 100;
    var b = new Date(String(debt.dateBorrowed || '') + 'T00:00:00'), d = _dlDue(debt);
    if (!d || isNaN(b.getTime())) return 0;
    var span = d - b;
    if (span <= 0) return _getDebtStatus(debt) === 'overdue' ? 100 : 0;
    return Math.max(0, Math.min(100, (_dlToday() - b) / span * 100));
  }

  function _dlHeldDays(debt) {
    var b = new Date(String(debt.dateBorrowed || '') + 'T00:00:00');
    if (isNaN(b.getTime())) return null;
    var end = _getDebtStatus(debt) === 'paid' && debt.paidAt ? new Date(debt.paidAt) : new Date();
    end.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((end - b) / 86400000));
  }

  function _dlKV(label, value, cls) {
    return '<div class="dl-kv' + (cls ? ' ' + cls : '') + '"><span class="dl-kv-l">' + _escHtml(label) + '</span><span class="dl-kv-v">' + value + '</span></div>';
  }

  function _dlRowHTML(debt) {
    var info = _dlStatusInfo(debt), paid = _getDebtStatus(debt) === 'paid';
    var open = !!_dlUI.open[debt.id], id = _escHtml(debt.id);
    var name = String(debt.debtorName || '?');
    var principal = Number(debt.amount) || 0;
    var interest = paid ? (Number(debt.interestPaid) || 0) : (Number(debt.interestAmount) || 0);
    var srcKey = debt.lendSource === 'cash' ? 'dlLendCash' : (debt.lendSource === 'bank' ? 'dlLendBank' : 'dlLendNone');
    var heldN = _dlHeldDays(debt);
    var progress = _dlProgress(debt);

    var sub = _escHtml(_pd_t('dlDueDate')) + ' ' + _escHtml(_formatDateISOtoVN(debt.expectedReturnDate)) +
      (debt.note ? ' · ' + _escHtml(debt.note) : '');
    var amtHtml = _escHtml(_formatVND(principal)) +
      (interest > 0 ? '<small class="dl-amt-plus">+' + _escHtml(_formatVND(interest)) + '</small>' : '');

    var grid = _dlKV(_pd_t('dlPrincipal'), _escHtml(_formatVND(principal)));
    if (interest > 0) {
      grid += _dlKV(_pd_t('dlInterest'), '+' + _escHtml(_formatVND(interest)), 'dl-kv--pos') +
              _dlKV(_pd_t('dlTotalBack'), _escHtml(_formatVND(principal + interest)), 'dl-kv--strong');
    }
    grid += _dlKV(_pd_t('dlLendFrom'), _escHtml(_pd_t(srcKey))) +
            _dlKV(_pd_t('dlHeldLabel'), heldN === null ? '—' : _escHtml(_pd_t('dlDaysUnit').replace('{n}', heldN))) +
            _dlKV(_pd_t('dlNoteLabel'), debt.note ? _escHtml(debt.note) : '<em>' + _escHtml(_pd_t('dlNoNote')) + '</em>', 'dl-kv--wide');

    return '<div class="dl-item dl-item--' + info.tone + (open ? ' is-open' : '') + '" role="listitem" data-debt-id="' + id + '">' +
      '<button type="button" class="dl-head" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="dl-p-' + id + '">' +
        '<span class="dl-avatar" aria-hidden="true">' + _escHtml(name.trim().charAt(0).toUpperCase() || '?') + '</span>' +
        '<span class="dl-who"><span class="dl-name">' + _escHtml(name) + '</span><span class="dl-sub">' + sub + '</span></span>' +
        '<span class="dl-amt">' + amtHtml + '</span>' +
        '<span class="dl-chip dl-chip--' + info.tone + '">' + info.icon + '<span>' + _escHtml(info.text) + '</span></span>' +
        _DL_ICONS.chev +
        (paid ? '' : '<i class="dl-bar dl-bar--' + info.tone + '" style="width:' + progress.toFixed(1) + '%" aria-hidden="true"></i>') +
      '</button>' +
      '<div class="dl-panel" id="dl-p-' + id + '" role="region" aria-label="' + _escHtml(name) + '"' + (open ? '' : ' hidden') + '>' +
        '<div class="dl-timeline" role="img" aria-label="' + _escHtml(_pd_t('dlProgress')) + '">' +
          '<div class="dl-track"><i class="dl-fill dl-fill--' + info.tone + '" style="width:' + progress.toFixed(1) + '%"></i></div>' +
          '<div class="dl-tl-labels"><span>' + _escHtml(_pd_t('dlBorrowed')) + ' · ' + _escHtml(_formatDateISOtoVN(debt.dateBorrowed)) + '</span>' +
          '<span>' + _escHtml(_pd_t('dlDueDate')) + ' · ' + _escHtml(_formatDateISOtoVN(debt.expectedReturnDate)) + '</span></div>' +
        '</div>' +
        '<div class="dl-grid">' + grid + '</div>' +
        '<div class="dl-acts">' +
          (paid ? '' : '<button type="button" class="dl-act dl-act--primary" data-act="paid" data-debt-id="' + id + '">' + _DL_ICONS.check + '<span>' + _escHtml(_pd_t('btnMarkPaid')) + '</span></button>') +
          (paid ? '' : '<button type="button" class="dl-act" data-act="edit" data-debt-id="' + id + '">' + _DL_ICONS.edit + '<span>' + _escHtml(_pd_t('btnEdit')) + '</span></button>') +
          '<button type="button" class="dl-act dl-act--danger" data-act="delete" data-debt-id="' + id + '">' + _DL_ICONS.trash + '<span>' + _escHtml(_pd_t('btnDelete')) + '</span></button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function _dlShowUndo(payload, msg, ms) {
    var box = _qs('#dl-undo');
    _dlUndo = payload || null;
    clearTimeout(_dlUndoTimer);
    if (!box) return;
    box.innerHTML = '<span class="dl-undo-txt">' + _escHtml(msg) + '</span>' +
      (payload ? '<button type="button" class="dl-undo-btn" id="dl-undo-btn">' + _escHtml(_pd_t('dlUndo')) + '</button>' : '');
    box.hidden = false;
    _dlUndoTimer = setTimeout(function () { var b = _qs('#dl-undo'); if (b) b.hidden = true; _dlUndo = null; }, ms || 8000);
  }

  function _dlDoUndo() {
    var u = _dlUndo;
    if (!u) return;
    _dlUndo = null;
    _ensureDebtData();
    if (u.kind === 'delete') {
      _data.debts.splice(Math.min(u.index, _data.debts.length), 0, u.debt);
      if (u.tx) { _data.transactions.push(u.tx); _renderAllViews(); _updateChart(); }
    } else if (u.kind === 'paid') {
      var d = _data.debts.find(function (x) { return x.id === u.debtId; });
      if (d) { d.status = 'pending'; delete d.paidAt; delete d.interestPaid; delete d.paidSource; }
      (u.txIds || [u.txId]).forEach(function (id) {
        var ti = _data.transactions.findIndex(function (t) { return t.id === id; });
        if (ti !== -1) _data.transactions.splice(ti, 1);
      });
      _renderAllViews();
      _updateChart();
    }
    _debouncedPersist();
    _refreshDebtSummary();
    _refreshDebtLedger();
    _dlShowUndo(null, _pd_t('dlUndone'), 3000);
  }

  function _dlBind() {
    var root = _qs('#dl-root');
    if (!root || root.dataset.bound === 'true') return;
    root.dataset.bound = 'true';
    var timer = null;

    root.addEventListener('click', function (e) {
      var f = e.target.closest('.dl-filter');
      if (f) { _dlUI.filter = f.getAttribute('data-filter'); _refreshDebtLedger(); return; }
      if (e.target.closest('#dl-undo-btn')) { _dlDoUndo(); return; }
    });
    var search = _qs('#dl-search');
    if (search) search.addEventListener('input', function () {
      clearTimeout(timer);
      var v = this.value;
      timer = setTimeout(function () { _dlUI.q = v; _refreshDebtLedger(); }, 120);
    });
    var sort = _qs('#dl-sort');
    if (sort) sort.addEventListener('change', function () { _dlUI.sort = this.value; _refreshDebtLedger(); });

    var list = _qs('#hub-cf-debt-body');
    if (list) list.addEventListener('click', function (e) {
      var act = e.target.closest('[data-act]');
      if (act) {
        e.stopPropagation();
        var id = act.getAttribute('data-debt-id'), kind = act.getAttribute('data-act');
        if (kind === 'paid') _markDebtPaid(id);
        else if (kind === 'edit') _openEditDebtModal(id);
        else if (kind === 'delete') _deleteDebt(id);
        return;
      }
      var head = e.target.closest('.dl-head');
      if (!head) return;
      var item = head.closest('.dl-item'), panel = item.querySelector('.dl-panel');
      var on = head.getAttribute('aria-expanded') !== 'true';
      head.setAttribute('aria-expanded', on ? 'true' : 'false');
      item.classList.toggle('is-open', on);
      if (panel) panel.hidden = !on;
      _dlUI.open[item.getAttribute('data-debt-id')] = on;
    });
  }

  function _refreshDebtLedger() {
    var listEl = _qs('#hub-cf-debt-body'), emptyEl = _qs('#hub-cf-debt-empty-state'), wrap = _qs('#hub-cf-debt-table-wrap');
    if (!listEl || !emptyEl || !wrap) return;
    var active = _getActiveDebts(), paid = _getPaidDebts();
    var overdue = active.filter(function (d) { return _getDebtStatus(d) === 'overdue'; });
    var soon = active.filter(_dlIsSoon);
    var debtBadge = _qs('#cf-nav-debt-badge');
    if (debtBadge) {
      var urgentCount = overdue.length + soon.length;
      if (active.length > 0) {
        debtBadge.textContent = String(active.length);
        debtBadge.hidden = false;
        debtBadge.classList.toggle('is-urgent', urgentCount > 0);
      } else {
        debtBadge.hidden = true;
        debtBadge.classList.remove('is-urgent');
      }
    }

    // ── Dải tóm tắt ──
    var now = new Date(), collected = paid.filter(function (d) {
      if (!d.paidAt) return false;
      var p = new Date(d.paidAt);
      return p.getFullYear() === now.getFullYear() && p.getMonth() === now.getMonth();
    });
    function sum(arr, withInterest) { return arr.reduce(function (s, d) { return s + (Number(d.amount) || 0) + (withInterest ? (Number(d.interestPaid) || 0) : 0); }, 0); }
    function tile(label, arr, tone, withInterest) {
      return '<div class="dl-stat dl-stat--' + tone + '"><span class="dl-stat-label">' + _escHtml(label) + '</span>' +
        '<span class="dl-stat-val">' + _escHtml(_formatVND(sum(arr, withInterest))) + '</span>' +
        '<span class="dl-stat-sub">' + _escHtml(_pd_t('dlCount').replace('{n}', arr.length)) + '</span></div>';
    }
    var stats = _qs('#dl-stats'), toolbar = _qs('#dl-toolbar');
    var hasAny = active.length + paid.length > 0;
    if (stats) {
      stats.hidden = !hasAny;
      stats.innerHTML = tile(_pd_t('dlStatPending'), active, 'neutral') + tile(_pd_t('dlStatOverdue'), overdue, overdue.length ? 'bad' : 'neutral') +
        tile(_pd_t('dlStatSoon'), soon, soon.length ? 'warn' : 'neutral') + tile(_pd_t('dlStatCollected'), collected, collected.length ? 'good' : 'neutral', true);
    }
    if (toolbar) toolbar.hidden = !hasAny;
    var subEl = _qs('#dl-subtitle');
    if (subEl) {
      var expectBack = active.reduce(function (s, d) { return s + (Number(d.amount) || 0) + (Number(d.interestAmount) || 0); }, 0);
      subEl.innerHTML = active.length
        ? '<strong>' + _escHtml(_formatVND(expectBack)) + '</strong> <span>' + _escHtml(_pd_t('dlSubtitle').replace('{n}', active.length)) + '</span>'
        : '';
    }

    // ── Bộ lọc (có số lượng) + ô tìm + sắp xếp ──
    var counts = { all: active.length, overdue: overdue.length, soon: soon.length, paid: paid.length };
    var labels = { all: 'dlFilterAll', overdue: 'dlFilterOverdue', soon: 'dlFilterSoon', paid: 'dlFilterPaid' };
    Array.prototype.forEach.call(document.querySelectorAll('#dl-filters .dl-filter'), function (b) {
      var k = b.getAttribute('data-filter');
      b.innerHTML = _escHtml(_pd_t(labels[k])) + ' <span class="dl-filter-n">' + counts[k] + '</span>';
      b.setAttribute('aria-pressed', _dlUI.filter === k ? 'true' : 'false');
      b.classList.toggle('is-on', _dlUI.filter === k);
    });
    var filtersEl = _qs('#dl-filters'); if (filtersEl) filtersEl.setAttribute('aria-label', _pd_t('dlFiltersLabel'));
    var search = _qs('#dl-search');
    if (search) { search.placeholder = _pd_t('dlSearch'); search.setAttribute('aria-label', _pd_t('dlSearch')); if (search.value !== _dlUI.q && document.activeElement !== search) search.value = _dlUI.q; }
    var sortEl = _qs('#dl-sort');
    if (sortEl) {
      sortEl.setAttribute('aria-label', _pd_t('dlSortLabel'));
      var opts = [['due', 'dlSortDue'], ['amount', 'dlSortAmount'], ['new', 'dlSortNew'], ['name', 'dlSortName']];
      sortEl.innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === _dlUI.sort ? ' selected' : '') + '>' + _escHtml(_pd_t(o[1])) + '</option>'; }).join('');
    }

    // ── Lọc → tìm → sắp xếp ──
    var pool = _dlUI.filter === 'paid' ? paid : (_dlUI.filter === 'overdue' ? overdue : (_dlUI.filter === 'soon' ? soon : active));
    var q = _catKey(_dlUI.q);
    if (q) pool = pool.filter(function (d) { return _catKey((d.debtorName || '') + ' ' + (d.note || '')).indexOf(q) !== -1; });
    pool = pool.slice();
    if (_dlUI.sort === 'amount') pool.sort(function (a, b) { return (Number(b.amount) || 0) - (Number(a.amount) || 0); });
    else if (_dlUI.sort === 'new') pool.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    else if (_dlUI.sort === 'name') pool.sort(function (a, b) { return String(a.debtorName || '').localeCompare(String(b.debtorName || ''), 'vi'); });
    // 'due': _getActiveDebts đã xếp quá hạn trước rồi theo ngày hẹn; _getPaidDebts theo ngày thu mới nhất

    // ── Hiển thị ──
    var noRes = _qs('#dl-noresult');
    var noneAtAll = _dlUI.filter !== 'paid' && active.length === 0;
    emptyEl.style.display = noneAtAll ? 'flex' : 'none';   // như cũ: chưa có nợ đang chờ → hiện trạng thái trống
    wrap.style.display = noneAtAll ? 'none' : '';
    if (!noneAtAll) {
      listEl.innerHTML = pool.map(_dlRowHTML).join('');
      if (noRes) {
        noRes.hidden = pool.length > 0;
        noRes.textContent = _dlUI.filter === 'paid' && paid.length === 0 ? _pd_t('emptyHistory') : _pd_t('dlNoResult');
      }
    }
    _dlBind();
  }

  function _updateDebtLanguage() {
    if (!_container) return;
    var dict = POCKET_DEBT_I18N[_getCFLang()] || POCKET_DEBT_I18N['vi'];

    var scopes = _container.querySelectorAll(_DEBT_SCOPES);
    Array.prototype.forEach.call(scopes, function (scope) {
      var els = scope.querySelectorAll('[data-i18n]');
      Array.prototype.forEach.call(els, function (el) {
        var key = el.getAttribute('data-i18n');
        if (key && dict[key] !== undefined) {
          if (_HTML_I18N_KEYS[key]) el.innerHTML = dict[key];
          else el.textContent = dict[key];
        }
      });

      var phEls = scope.querySelectorAll('[data-i18n-placeholder]');
      Array.prototype.forEach.call(phEls, function (el) {
        var key = el.getAttribute('data-i18n-placeholder');
        if (key && dict[key] !== undefined) {
          el.setAttribute('placeholder', dict[key]);
        }
      });
    });

    _refreshDebtLedger();
    var historyOverlay = _qs('#hub-cf-debt-history-overlay');
    if (historyOverlay && historyOverlay.style.display === 'flex') {
      _refreshDebtHistoryModal();
    }
    // Refresh debt recovery modal if visible
    var recoveryOverlay = _qs('#hub-cf-debt-recovery-overlay');
    if (recoveryOverlay && recoveryOverlay.style.display === 'flex') {
      var cashOption = _qs('#debt-recovery-source option[value="cash"]');
      var bankOption = _qs('#debt-recovery-source option[value="bank"]');
      var hintEl = _qs('#hub-cf-debt-recovery-overlay [data-i18n="hintRecoveryNoIncome"]');
      var cancelBtn = _qs('#hub-cf-debt-recovery-btn-cancel');
      var confirmBtn = _qs('#hub-cf-debt-recovery-btn-confirm');
      var labelEl = _qs('#hub-cf-debt-recovery-overlay [data-i18n="labelRecoverySource"]');
      var titleEl = _qs('#hub-cf-debt-recovery-overlay .hub-cf-modal-title');
      if (cashOption) cashOption.textContent = _pd_t('optionCash');
      if (bankOption) bankOption.textContent = _pd_t('optionBank');
      if (hintEl) hintEl.innerHTML = _pd_t('hintRecoveryNoIncome');
      if (cancelBtn) cancelBtn.textContent = _pd_t('btnCancel');
      if (confirmBtn) confirmBtn.textContent = _pd_t('btnConfirm');
      if (labelEl) labelEl.textContent = _pd_t('labelRecoverySource');
      if (titleEl) titleEl.textContent = _pd_t('recoveryTitle');
      recoveryOverlay.setAttribute('aria-label', _pd_t('recoveryTitle'));
    }
  }

  // ============================================================
  //   EVENT BINDING
  // ============================================================

  // ── QUICK ENTRY BEGIN ───────────────────────────────────────
  // Nhập nhanh một dòng: "phở 55k", "grab 48k bank hôm qua", "lương 20tr", "+trợ cấp 500k 5/10".
  // Chỉ phân tích câu → điền sẵn form → gọi lại đúng _saveTransaction() (không có đường lưu riêng).

  /** Chữ thường, bỏ dấu, GIỮ NGUYÊN ĐỘ DÀI (để đánh dấu vị trí trên chuỗi gốc). */
  function _cfqPlain(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), b = ch.normalize('NFD').charAt(0);
      if (ch === 'đ' || ch === 'Đ') b = 'd';
      out += b.toLowerCase();
    }
    return out;
  }

  // [id, [từ khóa không dấu]] — dùng khi lịch sử của bạn chưa biết từ đó
  var _CFQ_KW = {
    expense: [
      ['an-uong', ['pho', 'bun', 'com', 'banh mi', 'banh', 'xoi', 'chao', 'mi tom', 'an sang', 'an trua', 'an toi', 'an vat', 'an uong', 'an', 'tra sua', 'tra da', 'tra dao', 'tra chanh', 'cafe', 'ca phe', 'cf', 'nuoc ngot', 'nuoc mia', 'sinh to', 'bia', 'ruou', 'nhau', 'lau', 'nuong', 'do an', 'thuc an', 'quan an', 'nha hang', 'grabfood', 'shopeefood', 'kem', 'tra sua']],
      ['nha-o', ['tien nha', 'thue nha', 'nha tro', 'phong tro', 'tien dien', 'dien', 'tien nuoc', 'nuoc sinh hoat', 'wifi', 'internet', 'gas', 'tien rac', 'phi quan ly', 'chung cu', 'tien phong']],
      ['di-chuyen', ['grab', 'gojek', 'xanh sm', 'taxi', 'xang', 'do xang', 'xe om', 'gui xe', 've xe', 'xe buyt', 'bus', 'tau', 'may bay', 've may bay', 'sua xe', 'rua xe', 'thay lop', 'thay nhot', 'phi cau duong', 'bao duong xe', 'dang kiem']],
      ['tieu-dung-thiet-yeu', ['sieu thi', 'tap hoa', 'bach hoa', 'bach hoa xanh', 'winmart', 'vinmart', 'coop', 'di cho', 'giat', 'xa phong', 'dau goi', 'sua tam', 'kem danh rang', 'giay ve sinh', 'nuoc rua chen', 'bot giat', 'dien thoai', 'nap tien dien thoai', 'cuoc dien thoai', 'sim']],
      ['suc-khoe', ['thuoc', 'nha thuoc', 'kham', 'benh vien', 'bac si', 'y te', 'suc khoe', 'xet nghiem', 'vitamin', 'bao hiem y te', 'nha khoa', 'nho rang']],
      ['doodad', ['xem phim', 'phim', 'game', 'netflix', 'spotify', 'youtube', 'karaoke', 'du lich', 'di choi', 'choi', 'quan ao', 'giay dep', 'my pham', 'shopee', 'lazada', 'tiki', 'do choi', 'concert', 've xem']],
      ['cho-di', ['qua tang', 'mua qua', 'tang qua', 'tang ban', 'tang me', 'tang ba', 'bieu', 'li xi', 'lixi', 'mung cuoi', 'phong bi', 'tu thien', 'ung ho', 'cho me', 'cho ba', 'gui bo me', 'dong gop', 'qua sinh nhat']],
      ['phat-trien-ban-than', ['hoc', 'khoa hoc', 'hoc phi', 'sach', 'lop hoc', 'dong lop', 'gym', 'yoga', 'the thao', 'udemy', 'coursera', 'hoi thao', 'workshop', 'sach vo']],
      ['tiet-kiem', ['gui tiet kiem', 'chuyen vao tiet kiem', 'cho vao tiet kiem', 'gui tk']]
    ],
    income: [
      ['luong', ['luong', 'salary', 'tien thuong', 'thuong tet', 'thuong thang', 'bonus', 'thu nhap chinh']],
      ['kinh-doanh', ['ban hang', 'ban do', 'doanh thu', 'freelance', 'khach tra', 'lam them', 'hop dong', 'nhan job']],
      ['lai-dau-tu', ['tien lai', 'nhan lai', 'lai suat', 'lai tiet kiem', 'lai ngan hang', 'lai dau tu', 'co tuc', 'chung khoan', 'coin', 'crypto']],
      ['thu-nhap-bi-dong', ['cho thue', 'tien thue nha', 'ban quyen', 'affiliate', 'adsense', 'thu nhap bi dong']],
      ['tro-cap', ['tro cap', 'ho tro', 'phu cap', 'tien tro cap']],
      ['tiet-kiem', ['rut tiet kiem', 'rut tk']]
    ]
  };
  // Từ dễ nhầm khi bỏ dấu (thưởng/thường, lãi/lại, giày/giấy): chỉ nhận khi bạn GÕ CÓ DẤU
  var _CFQ_KW_DIAC = [
    ['income', 'luong', ['thưởng']], ['income', 'lai-dau-tu', ['lãi']],
    ['expense', 'doodad', ['giày']], ['expense', 'phat-trien-ban-than', ['thể thao']]
  ];
  var _CFQ_INCOME_CUES = /(^|[^a-z0-9])(nhan tien|nhan luong|nhan duoc|duoc cho|duoc tra|khach tra|hoan tien|hoan lai|thu nhap|thu tien)(?![a-z0-9])/;
  var _CFQ_BANK = /(^|[^a-z0-9])(bank|ck|chuyen khoan|ngan hang|the tin dung|the ghi no|quet the|atm|momo|zalopay|vcb|tcb|vietcombank|techcombank|visa)(?![a-z0-9])/;
  var _CFQ_CASH = /(^|[^a-z0-9])(tien mat|tm|cash)(?![a-z0-9])/;
  var _cfqKwRe = null, _cfqIdx = null, _cfqIdxStamp = -1;

  function _cfqCatList(type) { return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES; }
  function _cfqCatOk(type, id) { return id !== 'tiet-kiem' && _cfqCatList(type).some(function (c) { return c.id === id; }); }
  function _cfqFallbackCat(type) { return _cfqCatOk(type, type === 'income' ? 'thu-nhap-khac' : 'chi-phi-khac') ? (type === 'income' ? 'thu-nhap-khac' : 'chi-phi-khac') : _cfqCatList(type)[0].id; }

  function _cfqKwRegexes() {
    if (_cfqKwRe) return _cfqKwRe;
    _cfqKwRe = { expense: [], income: [] };
    ['expense', 'income'].forEach(function (type) {
      _CFQ_KW[type].forEach(function (row) {
        row[1].forEach(function (kw) {
          _cfqKwRe[type].push({ id: row[0], len: kw.length, re: new RegExp('(^|[^a-z0-9])' + kw.replace(/ /g, '\\s+') + '(?![a-z0-9])') });
        });
      });
    });
    return _cfqKwRe;
  }

  /** Học từ lịch sử: mô tả đã gặp → nhóm thường dùng. Dựng lại khi số giao dịch đổi. */
  function _cfqIndex() {
    var txs = (_data && _data.transactions) || [];
    if (_cfqIdx && _cfqIdxStamp === txs.length) return _cfqIdx;
    var idx = { byDesc: {}, byTok: {} };
    txs.forEach(function (tx) {
      if (!tx || tx.type === 'transfer' || !tx.desc || !tx.category || tx.category === 'thu-no' || tx.category === 'tiet-kiem') return;
      var type = tx.type === 'income' ? 'income' : 'expense';
      if (!_cfqCatOk(type, tx.category)) return;
      var key = _catKey(tx.desc);
      if (!key) return;
      var tag = (type === 'income' ? 'i:' : 'e:') + tx.category;
      (idx.byDesc[key] = idx.byDesc[key] || {})[tag] = ((idx.byDesc[key] || {})[tag] || 0) + 1;
      key.split(' ').forEach(function (tok) {
        if (tok.length < 3 || /^\d+$/.test(tok)) return;
        var o = (idx.byTok[tok] = idx.byTok[tok] || {});
        o[tag] = (o[tag] || 0) + 1;
      });
    });
    _cfqIdx = idx; _cfqIdxStamp = txs.length;
    return idx;
  }
  function _cfqPickTag(counts, forcedType, minTotal, minShare) {
    var best = null, total = 0;
    Object.keys(counts).forEach(function (tag) {
      if (forcedType && tag.charAt(0) !== (forcedType === 'income' ? 'i' : 'e')) return;
      total += counts[tag];
      if (!best || counts[tag] > counts[best]) best = tag;
    });
    if (!best || total < minTotal || counts[best] / total < minShare) return null;
    return { type: best.charAt(0) === 'i' ? 'income' : 'expense', category: best.slice(2) };
  }

  /** Đoán loại + nhóm: lịch sử của bạn → từ khóa → mặc định (đánh dấu "chưa chắc"). */
  function _cfqGuess(plainMasked, descKey, forcedType, descLower) {
    var idx = _cfqIndex(), hit = null;
    if (descKey && idx.byDesc[descKey]) hit = _cfqPickTag(idx.byDesc[descKey], forcedType, 1, 0.5);
    if (!hit && descKey) {
      var agg = {};
      descKey.split(' ').forEach(function (tok) {
        var o = idx.byTok[tok]; if (!o) return;
        Object.keys(o).forEach(function (tag) { agg[tag] = (agg[tag] || 0) + o[tag]; });
      });
      hit = _cfqPickTag(agg, forcedType, 2, 0.7);
    }
    if (hit && _cfqCatOk(hit.type, hit.category)) return { type: hit.type, category: hit.category, sure: true };

    for (var di = 0; di < _CFQ_KW_DIAC.length; di++) {
      var row = _CFQ_KW_DIAC[di];
      if (forcedType && forcedType !== row[0]) continue;
      if (!_cfqCatOk(row[0], row[1])) continue;
      for (var dj = 0; dj < row[2].length; dj++) {
        if (new RegExp('(^|[^\\p{L}])' + row[2][dj] + '(?![\\p{L}])', 'u').test(descLower || '')) return { type: row[0], category: row[1], sure: true };
      }
    }
    if (!forcedType && _CFQ_INCOME_CUES.test(plainMasked)) forcedType = 'income';
    var res = _cfqKwRegexes(), best = null;
    ['expense', 'income'].forEach(function (type) {
      if (forcedType && forcedType !== type) return;
      res[type].forEach(function (k) {
        if (!_cfqCatOk(type, k.id) || !k.re.test(plainMasked)) return;
        if (!best || k.len > best.len) best = { type: type, category: k.id, len: k.len };
      });
    });
    if (best) return { type: best.type, category: best.category, sure: true };

    var type2 = forcedType || (_CFQ_INCOME_CUES.test(plainMasked) ? 'income' : 'expense');
    return { type: type2, category: _cfqFallbackCat(type2), sure: false };
  }

  function _cfqIso(y, m, d) { return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }

  /**
   * Phân tích một dòng → bản nháp giao dịch (hoặc null nếu trống).
   * draft = { amount, type, category, source, y, m, d, desc, sure, assumedK, dateGiven }
   */
  function _cfqParse(raw, overrides) {
    var text = String(raw == null ? '' : raw).normalize('NFC').trim();
    if (!text) return null;
    overrides = overrides || {};
    var forced = overrides.type || null;
    var lead = /^\s*([+＋]|[-−–])\s*/.exec(text);
    if (lead) { if (!forced) forced = /[+＋]/.test(lead[1]) ? 'income' : 'expense'; text = text.slice(lead[0].length); }

    var plain = _cfqPlain(text), n = text.length;
    var used = [];                                  // [start, end) đã tiêu thụ (ngày / số tiền / nguồn)
    function mark(a, b) { used.push([a, b]); }
    function masked() {
      var chars = plain.split('');
      used.forEach(function (r) { for (var i = r[0]; i < r[1]; i++) chars[i] = ' '; });
      return chars.join('');
    }

    // ── Ngày ──
    var now = new Date(), today = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
    function shiftDay(delta) { var x = new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta); return { y: x.getFullYear(), m: x.getMonth() + 1, d: x.getDate() }; }
    var date = null, m;
    if ((m = /(^|[^a-z0-9])hom nay(?![a-z0-9])/.exec(plain))) { mark(m.index + m[1].length, m.index + m[0].length); date = today; }
    else if ((m = /(^|[^a-z0-9])hom qua(?![a-z0-9])/.exec(plain))) { mark(m.index + m[1].length, m.index + m[0].length); date = shiftDay(-1); }
    else if ((m = /(^|[^a-z0-9])hom kia(?![a-z0-9])/.exec(plain))) { mark(m.index + m[1].length, m.index + m[0].length); date = shiftDay(-2); }
    else if ((m = /(^|[^\d\/])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d\/])/.exec(plain))) {
      var dd = +m[2], mm = +m[3], yy = m[4] ? (m[4].length === 2 ? 2000 + +m[4] : +m[4]) : today.y;
      var t = new Date(yy, mm - 1, dd);
      if (mm >= 1 && mm <= 12 && dd >= 1 && t.getFullYear() === yy && t.getMonth() === mm - 1 && t.getDate() === dd) {
        if (!m[4] && t.getTime() - now.getTime() > 30 * 86400000) yy -= 1;      // "28/12" gõ vào tháng 1 = năm trước
        mark(m.index + m[1].length, m.index + m[0].length); date = { y: yy, m: mm, d: dd };
      }
    } else if ((m = /(^|[^a-z0-9])ngay (\d{1,2})(?![a-z0-9\/])/.exec(plain))) {
      var nd = +m[2];
      if (nd >= 1 && nd <= 31) {
        var tt = new Date(today.y, today.m - 1, nd);
        if (tt.getMonth() !== today.m - 1) tt = null;
        else if (nd > today.d) tt = new Date(today.y, today.m - 2, nd);          // ngày chưa tới → tháng trước
        if (tt && tt.getDate() === nd) { mark(m.index + m[1].length, m.index + m[0].length); date = { y: tt.getFullYear(), m: tt.getMonth() + 1, d: nd }; }
      }
    }

    // ── Số tiền: 35k · 1tr2 · 1,5tr · 2 triệu rưỡi · 2tr 500k · 55.000 · 55 (=55k) ──
    var amount = 0, assumedK = false, mp = masked(), units = { k: 1e3, nghin: 1e3, ngan: 1e3, tr: 1e6, trieu: 1e6, m: 1e6, cu: 1e6, ty: 1e9, ti: 1e9 };
    var reU = /(\d+)(?:[.,](\d{1,3}))?\s*(nghin|ngan|trieu|tr|ty|ti|cu|k|m)(?![a-z])/g, um, lastEnd = -1, lastMult = Infinity, haveUnit = false;
    while ((um = reU.exec(mp))) {
      var mult = units[um[3]], val = parseFloat(um[1] + '.' + (um[2] || '0')) * mult, end = um.index + um[0].length;
      var tail = /^(\d{1,3})(?![\d]|\s*(?:k|m|tr|nghin|ngan|trieu|ty|ti|cu)(?![a-z]))/.exec(mp.slice(end));
      if (tail) { val += (+tail[1]) / Math.pow(10, tail[1].length) * mult; end += tail[0].length; }
      var half = /^\s*ruoi(?![a-z])/.exec(mp.slice(end));
      if (half) { val += mult / 2; end += half[0].length; }
      var adjacent = lastEnd >= 0 && /^\s*$/.test(mp.slice(lastEnd, um.index)) && mult < lastMult;
      if (!haveUnit) { amount = val; haveUnit = true; mark(um.index, end); }
      else if (adjacent) { amount += val; mark(um.index, end); }
      else break;
      lastEnd = end; lastMult = mult; reU.lastIndex = end;
    }
    if (!haveUnit) {
      mp = masked();
      var rePl = /(\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+)/g, pm, bestN = null;
      while ((pm = rePl.exec(mp))) {
        var v = parseInt(pm[1].replace(/[.,]/g, ''), 10);
        if (!isNaN(v) && (!bestN || v > bestN.v)) bestN = { v: v, a: pm.index, b: pm.index + pm[0].length };
      }
      if (bestN) {
        amount = bestN.v; mark(bestN.a, bestN.b);
        if (amount > 0 && amount < 1000) { amount *= 1000; assumedK = true; }   // "phở 55" → 55.000
      }
    }
    amount = Math.round(amount);
    if (!(amount > 0) || amount > 1e12) amount = 0;

    // ── Nguồn tiền ──
    var source = null, sm;
    mp = masked();
    if ((sm = _CFQ_BANK.exec(mp))) { source = 'bank'; mark(sm.index + sm[1].length, sm.index + sm[0].length); }
    else if ((sm = _CFQ_CASH.exec(mp))) { source = 'cash'; mark(sm.index + sm[1].length, sm.index + sm[0].length); }
    if (!source) {
      var lastSrc = null; try { lastSrc = localStorage.getItem('hub_cf_last_source'); } catch (_) {}
      source = (lastSrc === 'bank' || lastSrc === 'cash' || lastSrc === 'savings' || lastSrc === 'uncategorized') ? lastSrc : 'bank';
    }

    // ── Mô tả = phần còn lại của câu gốc ──
    var chars = text.split('');
    used.forEach(function (r) { for (var i = r[0]; i < r[1]; i++) chars[i] = ' '; });
    var desc = chars.join('').replace(/\s+/g, ' ').replace(/^[\s,.;:\-–·]+|[\s,.;:\-–·]+$/g, '');
    if (desc.length > 120) desc = desc.slice(0, 120);
    if (desc) desc = desc.charAt(0).toUpperCase() + desc.slice(1);

    // ── Chuyển ví (tiết kiệm): "gửi tiết kiệm 1tr3", "rút tiết kiệm 500k" ──
    if (!forced) {
      var tp = ' ' + _cfqPlain(text).replace(/[^a-z0-9]+/g, ' ') + ' ';
      var wd = /(^|\s)(rut tiet kiem|rut tu tiet kiem|rut tk|lay tiet kiem)(?=\s)/.test(tp);
      var dp = !wd && /(^|\s)(gui tiet kiem|gui tk|chuyen vao tiet kiem|cho vao tiet kiem|chuyen tiet kiem|nap tiet kiem|tiet kiem)(?=\s)/.test(tp);
      if (amount > 0 && (wd || dp)) {
        var wallet = (source === 'bank' || source === 'cash' || source === 'uncategorized') ? source : 'bank';
        var tFrom = wd ? 'savings' : wallet, tTo = wd ? wallet : 'savings';
        if (overrides.from) tFrom = overrides.from;
        if (overrides.to) tTo = overrides.to;
        var tdt = date || today;
        if (overrides.date) { var tdm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(overrides.date); if (tdm) tdt = { y: +tdm[1], m: +tdm[2], d: +tdm[3] }; }
        return { amount: amount, type: 'transfer', from: tFrom, to: tTo, category: TRANSFER_CATEGORY.id, source: wallet,
          y: tdt.y, m: tdt.m, d: tdt.d, desc: desc, sure: true, assumedK: assumedK, dateGiven: !!date };
      }
    }

    // ── Loại + nhóm ──
    var g = _cfqGuess(' ' + _cfqPlain(desc).replace(/[^a-z0-9]+/g, ' ') + ' ', _catKey(desc), forced, desc.toLowerCase());
    var type = g.type, category = g.category, sure = g.sure;
    if (overrides.category && _cfqCatOk(type, overrides.category)) { category = overrides.category; sure = true; }
    if (overrides.source) source = overrides.source;

    var dt = date || today;
    if (overrides.date) { var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(overrides.date); if (dm) dt = { y: +dm[1], m: +dm[2], d: +dm[3] }; }
    return { amount: amount, type: type, category: category, source: source, y: dt.y, m: dt.m, d: dt.d, desc: desc, sure: sure, assumedK: assumedK, dateGiven: !!date };
  }
  // ── QUICK ENTRY END ─────────────────────────────────────────


  // ── QUICK ENTRY UI BEGIN ────────────────────────────────────
  // • Nhiều khoản một lần: tách bằng xuống dòng · ; · | · dấu phẩy (không tách "1,5tr" hay "55,000").
  //   Một dòng chỉ có ngày ("hôm qua", "5/10") là tiêu đề ngày cho các dòng phía sau.
  // • Khi chưa chắc nhóm: hiện chip gợi ý xếp hạng theo lịch sử gần đây + mức tiền gần giống + giờ trong ngày. Alt+1…4 chọn nhanh.
  // • Lưu vẫn đi qua ĐÚNG _saveTransaction() / _createTransfer() (không có đường ghi riêng).

  var _cfqOv = {};                 // ghi đè khi chỉ có 1 khoản (giữ khi gõ tiếp)
  var _cfqRowOv = {};              // ghi đè theo từng dòng (khóa = nội dung dòng)
  var _cfqOff = {};                // dòng bị bỏ chọn khi lưu nhiều khoản
  var _cfqState = { mode: 'none', rows: [] };
  var _cfqDraft = null, _cfqUndoTimer = null, _cfqMoreRow = -1;
  var _cfqPrev = { keys: {}, pick: {} };   // để chỉ chạy hiệu ứng cho phần MỚI xuất hiện (không nhấp nháy khi gõ)
  var _CFQ_MAC = /Mac|iPhone|iPad/i.test((typeof navigator !== 'undefined' && navigator.platform) || '');

  function _cfqEl(id) { return document.getElementById(id); }
  function _cfqReset() { _cfqOv = {}; _cfqRowOv = {}; _cfqOff = {}; _cfqMoreRow = -1; }
  function _cfqFit(input) {
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 132) + 'px';
  }

  // ── Tách nhiều khoản ────────────────────────────────────────
  function _cfqSplit(raw) {
    var s = String(raw == null ? '' : raw).replace(/\r/g, ''), out = [], buf = '', i, ch;
    function push(hard) {
      var t = buf.replace(/\s+/g, ' ').trim(); buf = '';
      if (t) out.push({ text: t, hard: hard });
      else if (hard && out.length) out[out.length - 1].hard = true;
    }
    for (i = 0; i < s.length; i++) {
      ch = s.charAt(i);
      if (ch === '\n' || ch === ';' || ch === '；' || ch === '|' || ch === '·' || ch === '•') push(true);
      else if (ch === ',' || ch === '，') {
        if (/\d/.test(s.charAt(i - 1)) && /\d/.test(s.charAt(i + 1))) buf += ch;   // 1,5tr · 55,000
        else push(false);
      } else buf += ch;
    }
    push(true);
    return out;
  }

  function _cfqIsHeader(p) { return !!p && !p.amount && p.dateGiven && !p.desc; }

  /** Chuỗi → danh sách dòng { key, text, hdr, i }. Dòng chỉ có ngày thành tiêu đề cho các dòng sau. */
  function _cfqRows(raw) {
    var segs = _cfqSplit(raw), items = [], pend = '', i, p, tx;
    // 1) "ăn tối, bạn bè 200k": đoạn không có số tiền sau dấu phẩy → dính vào đoạn kế tiếp
    for (i = 0; i < segs.length; i++) {
      tx = pend ? pend + ' ' + segs[i].text : segs[i].text;
      p = _cfqParse(tx);
      if (p && !p.amount && !_cfqIsHeader(p) && !segs[i].hard && i < segs.length - 1) { pend = tx; continue; }
      pend = '';
      items.push({ text: tx, hard: segs[i].hard });
    }
    // 2) "phở 55k, ngon": đoạn cuối không có số tiền sau dấu phẩy → dính lại vào dòng trước
    if (items.length > 1) {
      var last = items[items.length - 1], pl = _cfqParse(last.text);
      if (pl && !pl.amount && !_cfqIsHeader(pl) && !items[items.length - 2].hard) {
        items[items.length - 2].text += ' ' + last.text; items.pop();
      }
    }
    var rows = [], seen = {}, hdr = null;
    items.forEach(function (it) {
      var p0 = _cfqParse(it.text);
      if (!p0) return;
      if (_cfqIsHeader(p0)) { hdr = { y: p0.y, m: p0.m, d: p0.d }; return; }
      var base = it.text.toLowerCase();
      seen[base] = (seen[base] || 0) + 1;
      rows.push({ key: base + '#' + seen[base], text: it.text, hdr: hdr, i: rows.length });
    });
    return rows;
  }

  function _cfqBuild(row, ov) {
    var d = _cfqParse(row.text, ov);
    if (d && d.amount && row.hdr && !d.dateGiven && !(ov && ov.date)) { d.y = row.hdr.y; d.m = row.hdr.m; d.d = row.hdr.d; }
    return d;
  }
  function _cfqCollect(raw) {
    var rows = _cfqRows(raw), single = rows.length === 1;
    rows.forEach(function (r) {
      r.ov = single ? _cfqOv : (_cfqRowOv[r.key] || {});
      r.d = _cfqBuild(r, r.ov);
    });
    return rows.filter(function (r) { return !!r.d; });
  }
  function _cfqSaveable(r) {
    var d = r.d;
    return !!(d && d.amount > 0 && !_cfqOff[r.key] && !(d.type === 'transfer' && d.from === d.to));
  }
  function _cfqFirstUnsureIdx(rows) {
    for (var i = 0; i < rows.length; i++) {
      var d = rows[i].d;
      if (d && d.amount > 0 && d.type !== 'transfer' && !d.sure && !_cfqOff[rows[i].key]) return i;
    }
    return -1;
  }

  // ── Gợi ý nhóm ──────────────────────────────────────────────
  function _cfqHourPrior(type, id, h) {
    if (type !== 'expense') return 0;
    var meal = (h >= 6 && h <= 9) || (h >= 11 && h <= 14) || (h >= 17 && h <= 21);
    if (id === 'an-uong') return meal ? 1 : 0.3;
    if (id === 'di-chuyen') return ((h >= 6 && h <= 9) || (h >= 16 && h <= 19)) ? 0.6 : 0.2;
    if (id === 'tieu-dung-thiet-yeu') return (h >= 17 && h <= 21) ? 0.4 : 0.2;
    if (id === 'doodad') return h >= 19 ? 0.4 : 0.1;
    return 0;
  }
  /** Top-N nhóm hợp lý nhất: lịch sử 180 ngày (gần hơn nặng hơn) + số tiền gần giống + giờ trong ngày. */
  function _cfqSuggest(d, limit) {
    var type = d.type === 'income' ? 'income' : 'expense', now = Date.now(), h = new Date().getHours();
    var fb = _cfqFallbackCat(type), score = {}, order = [];
    _cfqCatList(type).forEach(function (c) {
      if (!_cfqCatOk(type, c.id) || c.id === fb) return;
      score[c.id] = _cfqHourPrior(type, c.id, h) * 0.5; order.push(c);
    });
    var txs = (_data && _data.transactions) || [];
    for (var i = 0; i < txs.length; i++) {
      var t = txs[i];
      if (!t || t.type !== type || !Object.prototype.hasOwnProperty.call(score, t.category)) continue;
      var ts = t.createdAt || new Date(t.year, (t.month || 1) - 1, t.day || 1).getTime();
      var age = (now - ts) / 86400000;
      if (age > 180) continue;
      var w = age <= 14 ? 1 : (age <= 60 ? 0.6 : 0.3);
      var ratio = (t.amount > 0 && d.amount > 0) ? Math.max(t.amount, d.amount) / Math.min(t.amount, d.amount) : 99;
      if (ratio <= 1.5) w *= 1.8; else if (ratio <= 3) w *= 1.2;
      score[t.category] += w;
    }
    return order.map(function (c, idx) { return { c: c, s: score[c.id], i: idx }; })
      .sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); })
      .slice(0, limit).map(function (x) { return x.c; });
  }

  // ── HTML ────────────────────────────────────────────────────
  function _cfqSplitLabel(s) { var m = /^(\S+)\s+([\s\S]*)$/.exec(String(s)); return m ? [m[1], m[2]] : ['', String(s)]; }
  function _cfqCatLabel(c) { return _getCFLang() === 'en' ? c.name : (c.nameVI || c.name); }

  function _cfqChips(d, idx, withKeys) {
    var sug = _cfqSuggest(d, 4), have = {}, open = _cfqMoreRow === idx;
    var fresh = !_cfqPrev.pick[idx];
    sug.forEach(function (c) { have[c.id] = 1; });
    function chip(c, n, delay) {
      var p = _cfqSplitLabel(_cfqCatLabel(c)), key = n && withKeys;
      return '<button type="button" class="cfq-chip" style="--i:' + delay + '" data-cfq-pick="' + _escHtml(c.id) + '" data-row="' + idx + '"' +
        (key ? ' aria-keyshortcuts="Alt+' + n + '"' : '') + '>' +
        '<span class="cfq-chip-ico" aria-hidden="true">' + _escHtml(p[0]) + '</span><span class="cfq-chip-txt">' + _escHtml(p[1]) + '</span>' +
        (key ? '<kbd class="cfq-kbd" title="Alt+' + n + '" aria-hidden="true">' + n + '</kbd>' : '') + '</button>';
    }
    var h = '<div class="cfq-pick' + (fresh ? ' is-fresh' : '') + '" role="group" aria-label="' + _escHtml(_t('cfqPick')) + '">' +
      '<div class="cfq-pick-head"><span class="cfq-pick-lbl">' + _escHtml(_t('cfqPick')) + '</span>' +
      (withKeys ? '<span class="cfq-pick-keys" aria-hidden="true">' + (_CFQ_MAC ? '⌥' : 'Alt') + ' + 1–' + Math.max(1, sug.length) + '</span>' : '') + '</div>';
    sug.forEach(function (c, k) { h += chip(c, k + 1, k); });
    h += '<button type="button" class="cfq-chip cfq-chip--more" style="--i:' + sug.length + '" data-cfq-more="' + idx + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      _escHtml(_t('cfqMore')) + '<span aria-hidden="true">' + (open ? ' ▴' : ' ▾') + '</span></button>';
    if (open) {
      h += '<div class="cfq-pick-all">';
      _cfqCatList(d.type === 'income' ? 'income' : 'expense').forEach(function (c) {
        if (_cfqCatOk(d.type === 'income' ? 'income' : 'expense', c.id) && !have[c.id]) h += chip(c, 0, 0);
      });
      h += '</div>';
    }
    return h + '</div>';
  }

  function _cfqTypeBtn(d, idx, small) {
    var isT = d.type === 'transfer';
    var label = isT ? _t('cfqTransfer') : (d.type === 'income' ? _t('cfqIncome') : _t('cfqExpense'));
    var aria = isT ? _t('transferSwap') : _t('cfqToggleType');
    return '<button type="button" class="cfq-type' + (small ? ' cfq-type--sm' : '') + ' is-' + d.type + '"' + (small ? '' : ' id="cfq-type"') +
      ' data-cfq-type="' + idx + '" aria-label="' + _escHtml(aria) + '" title="' + _escHtml(aria) + '">' + _escHtml(label) + '</button>';
  }
  function _cfqAmountHtml(d, cls) {
    return '<span class="cfq-amount cfd-num is-' + d.type + (cls ? ' ' + cls : '') + '">' + _escHtml(_formatVNFull(d.amount)) + '</span>';
  }
  function _cfqWalletOpts(sel) {
    var list = TRANSFER_WALLETS.slice();
    if (list.indexOf(sel) < 0) list.push(sel);
    return list.map(function (w) {
      return '<option value="' + w + '"' + (w === sel ? ' selected' : '') + '>' + _escHtml(_walletIcon(w) + ' ' + _walletLabel(w)) + '</option>';
    }).join('');
  }
  function _cfqCatOpts(d) {
    return _cfqCatList(d.type).map(function (c) {
      return '<option value="' + _escHtml(c.id) + '"' + (c.id === d.category ? ' selected' : '') + '>' + _escHtml(_cfqCatLabel(c)) + '</option>';
    }).join('');
  }
  function _cfqSrcOpts(sel) {
    return [['bank', 'sourceBank'], ['cash', 'sourceCash'], ['savings', 'sourceSavings'], ['uncategorized', 'sourceUncategorized']].map(function (r) {
      return '<option value="' + r[0] + '"' + (r[0] === sel ? ' selected' : '') + '>' + _escHtml(_t(r[1])) + '</option>';
    }).join('');
  }
  function _cfqMetaHtml(d, idx, ids) {
    function id(n) { return ids ? ' id="cfq-' + n + '"' : ''; }
    var h = '<input type="date" class="cfq-field"' + id('date') + ' data-f="date" value="' + _cfqIso(d.y, d.m, d.d) + '" aria-label="' + _escHtml(_t('cfqDate')) + '">';
    if (d.type === 'transfer') {
      h += '<select class="cfq-field"' + id('from') + ' data-f="from" aria-label="' + _escHtml(_t('labelFrom')) + '">' + _cfqWalletOpts(d.from) + '</select>' +
        '<span class="cfq-arrow" aria-hidden="true">→</span>' +
        '<select class="cfq-field"' + id('to') + ' data-f="to" aria-label="' + _escHtml(_t('labelTo')) + '">' + _cfqWalletOpts(d.to) + '</select>';
    } else {
      h += '<select class="cfq-field"' + id('cat') + ' data-f="cat" aria-label="' + _escHtml(_t('cfqCategory')) + '">' + _cfqCatOpts(d) + '</select>' +
        '<select class="cfq-field"' + id('src') + ' data-f="src" aria-label="' + _escHtml(_t('cfqSource')) + '">' + _cfqSrcOpts(d.source) + '</select>';
    }
    return h;
  }
  function _cfqNotes(d) {
    var n = [];
    if (d.type === 'transfer' && d.from === d.to) n.push(_t('transferSame'));
    if (d.assumedK) n.push(_t('cfqAssumedK').replace('{x}', _formatVNFull(d.amount)));
    return n.join(' · ');
  }

  function _cfqSingleHtml(r, idx) {
    var d = r.d, unsure = d.type !== 'transfer' && !d.sure;
    var h = '<div class="cfq-item cfq-card' + (unsure ? ' is-unsure' : '') + '" data-row="' + idx + '">' +
      '<div class="cfq-top">' + _cfqTypeBtn(d, idx, false) + _cfqAmountHtml(d) +
      (d.desc ? '<span class="cfq-desc">' + _escHtml(d.desc) + '</span>' : '') + '</div>' +
      '<div class="cfq-meta">' + _cfqMetaHtml(d, idx, true) + '</div>';
    var notes = _cfqNotes(d);
    if (notes) h += '<div class="cfq-note">' + _escHtml(notes) + '</div>';
    if (unsure) h += _cfqChips(d, idx, true);
    return h + '</div>';
  }

  function _cfqRowHtml(r, idx, firstUnsure) {
    var d = r.d, isNew = !_cfqPrev.keys[r.key];
    if (!(d.amount > 0)) {
      return '<li class="cfq-item cfq-row is-bad' + (isNew ? ' is-new' : '') + '" data-row="' + idx + '" style="--i:' + idx + '">' +
        '<span class="cfq-bad-ico" aria-hidden="true">!</span>' +
        '<span class="cfq-rdesc">' + _escHtml(r.text) + '</span>' +
        '<span class="cfq-rnote">' + _escHtml(_t('cfqMissAmt')) + '</span></li>';
    }
    var off = !!_cfqOff[r.key], unsure = d.type !== 'transfer' && !d.sure && !off;
    var h = '<li class="cfq-item cfq-row' + (off ? ' is-off' : '') + (unsure ? ' is-unsure' : '') + (isNew ? ' is-new' : '') + '" data-row="' + idx + '" style="--i:' + idx + '">' +
      '<label class="cfq-check" title="' + _escHtml(_t('cfqIncludeRow')) + '"><input type="checkbox" data-cfq-sel="' + idx + '"' + (off ? '' : ' checked') +
      ' aria-label="' + _escHtml(_t('cfqIncludeRow')) + '"><span class="cfq-box" aria-hidden="true"></span></label>' +
      '<div class="cfq-rbody"><div class="cfq-rline">' + _cfqTypeBtn(d, idx, true) +
      '<span class="cfq-rdesc">' + _escHtml(d.desc || '') + '</span>' + _cfqAmountHtml(d, 'cfq-ramt') + '</div>' +
      '<div class="cfq-meta">' + _cfqMetaHtml(d, idx, false) + '</div>';
    var notes = _cfqNotes(d);
    if (notes) h += '<div class="cfq-note">' + _escHtml(notes) + '</div>';
    if (unsure) h += _cfqChips(d, idx, idx === firstUnsure);
    return h + '</div></li>';
  }

  function _cfqBatchHtml(rows) {
    var out = 0, inc = 0, tr = 0, saveable = 0, first = _cfqFirstUnsureIdx(rows);
    rows.forEach(function (r) {
      if (!_cfqSaveable(r)) return;
      saveable++;
      if (r.d.type === 'income') inc += r.d.amount;
      else if (r.d.type === 'transfer') tr += r.d.amount;
      else out += r.d.amount;
    });
    var sum = [];
    if (out) sum.push(_escHtml(_t('cfqExpense')) + ' <b>' + _escHtml(_formatVNFull(out)) + '</b>');
    if (inc) sum.push(_escHtml(_t('cfqIncome')) + ' <b>' + _escHtml(_formatVNFull(inc)) + '</b>');
    if (tr) sum.push(_escHtml(_t('cfqTransfer')) + ' <b>' + _escHtml(_formatVNFull(tr)) + '</b>');
    var countLabel = _t('cfqRowsN').replace('{n}', saveable === rows.length ? rows.length : (saveable + '/' + rows.length));
    var h = '<div class="cfq-bhead"><span class="cfq-bcount">' + _escHtml(countLabel) + '</span>' +
      '<span class="cfq-bsum">' + sum.join(' · ') + '</span></div><ul class="cfq-rows">';
    rows.forEach(function (r, i) { h += _cfqRowHtml(r, i, first); });
    return h + '</ul>';
  }

  function _cfqSetSave(btn, mode, n) {
    if (!btn) return;
    btn.textContent = (mode === 'batch') ? _t('cfqSaveN').replace('{n}', n) : _t('cfqSave');
    btn.disabled = n < 1;
  }

  function _cfqRender() {
    var box = _cfqEl('cfq-preview'), saveBtn = _cfqEl('cfq-save'), input = _cfqEl('cfq-input'), clearBtn = _cfqEl('cfq-clear');
    if (!box || !input) return;
    var raw = String(input.value || '');
    if (clearBtn) clearBtn.hidden = !raw;
    var bar = input.closest ? input.closest('.cfq-bar') : null;
    if (bar) bar.classList.toggle('has-value', !!raw.trim());
    if (!raw.trim()) {
      _cfqState = { mode: 'none', rows: [] }; _cfqDraft = null; _cfqPrev = { keys: {}, pick: {} };
      box.hidden = true; box.innerHTML = ''; _cfqSetSave(saveBtn, 'single', 0);
      return;
    }
    var rows = _cfqCollect(raw);
    box.hidden = false;
    if (!rows.length || (rows.length === 1 && !rows[0].d.amount)) {
      _cfqState = { mode: 'need', rows: rows }; _cfqDraft = null; _cfqPrev = { keys: {}, pick: {} };
      box.className = 'cfq-preview';
      box.innerHTML = '<span class="cfq-need">' + _escHtml(_t('cfqNeedAmount')) + '</span>';
      _cfqSetSave(saveBtn, 'single', 0);
      return;
    }
    var mode = rows.length === 1 ? 'single' : 'batch', prev = { keys: {}, pick: {} };
    _cfqState = { mode: mode, rows: rows };
    _cfqDraft = rows[0].d;
    box.className = 'cfq-preview' + (mode === 'batch' ? ' is-batch' : '');
    box.innerHTML = mode === 'single' ? _cfqSingleHtml(rows[0], 0) : _cfqBatchHtml(rows);
    rows.forEach(function (r, i) {
      prev.keys[r.key] = 1;
      if (r.d.amount > 0 && r.d.type !== 'transfer' && !r.d.sure && !_cfqOff[r.key]) prev.pick[i] = 1;
    });
    _cfqPrev = prev;
    _cfqSetSave(saveBtn, mode, rows.filter(_cfqSaveable).length);
  }

  function _cfqShowDone(html, ms) {
    var done = _cfqEl('cfq-done');
    if (!done) return;
    done.innerHTML = html; done.hidden = false;
    clearTimeout(_cfqUndoTimer);
    _cfqUndoTimer = setTimeout(function () { var el = _cfqEl('cfq-done'); if (el) el.hidden = true; }, ms || 8000);
  }

  // ── Ghi đè / chọn nhóm ──────────────────────────────────────
  function _cfqSetOv(idx, patch) {
    var r = _cfqState.rows[idx];
    if (!r) return;
    var o = (_cfqRowOv[r.key] = _cfqRowOv[r.key] || {}), single = _cfqState.rows.length === 1;
    Object.keys(patch).forEach(function (k) {
      if (patch[k] == null) { delete o[k]; if (single) delete _cfqOv[k]; }
      else { o[k] = patch[k]; if (single) _cfqOv[k] = patch[k]; }
    });
  }
  function _cfqApplyCat(idx, id) {
    var r = _cfqState.rows[idx];
    if (!r || !r.d || !_cfqCatOk(r.d.type, id)) return;
    _cfqSetOv(idx, { category: id });
    _cfqMoreRow = -1;
    _cfqRender();
  }
  function _cfqSettle(item) {
    if (!item) return;
    item.classList.remove('is-unsure');
    var p = item.querySelector('.cfq-pick');
    if (p && p.parentNode) p.parentNode.removeChild(p);
  }

  // ── Lưu ─────────────────────────────────────────────────────
  /** Lưu MỘT khoản qua đúng đường cũ. Trả về giao dịch mới hoặc null. */
  function _cfqCommitDraft(d) {
    if (d.type === 'transfer') {
      var ttx = _createTransfer({ amount: d.amount, iso: _cfqIso(d.y, d.m, d.d), desc: d.desc, from: d.from, to: d.to });
      try { localStorage.setItem('hub_cf_last_transfer', d.from + '>' + d.to); } catch (_) {}
      if (_currentMonth && (ttx.year !== _currentMonth.year || ttx.month !== _currentMonth.month)) {
        _currentMonth.year = ttx.year; _currentMonth.month = ttx.month;
      }
      _debouncedPersist();
      _renderAllViews();
      _updateChart();
      return ttx;
    }
    var prevTab = _activeTab, prevEditing = _editingTxId, prevFlag = window.isEditingTransactionMode;
    var before = _data.transactions.length;
    try {
      _editingTxId = null;
      window.isEditingTransactionMode = false;
      _activeTab = d.type;
      _populateCategories();
      var set = function (sel, v) { var el = _qs(sel); if (el) el.value = v; };
      set('#hub-cf-amount', String(d.amount));
      set('#hub-cf-date', _cfqIso(d.y, d.m, d.d));
      set('#hub-cf-desc', d.desc || '');
      set('#hub-cf-source', d.source);
      set('#hub-cf-category', d.category);
      _saveTransaction();
    } finally {
      _activeTab = prevTab; _editingTxId = prevEditing; window.isEditingTransactionMode = prevFlag;
      _populateCategories();
    }
    return _data.transactions.length === before + 1 ? _data.transactions[before] : null;
  }

  function _cfqUndoBtn(ids, all) {
    return '<button type="button" class="cfq-undo" id="cfq-undo" data-id="' + _escHtml(ids.join(',')) + '">' + _escHtml(all ? _t('cfqUndoAll') : _t('cfqUndo')) + '</button>';
  }

  function _cfqCommit() {
    var input = _cfqEl('cfq-input'), st = _cfqState;
    if (!input || !_data || !Array.isArray(_data.transactions) || (st.mode !== 'single' && st.mode !== 'batch')) return;
    var rows = st.rows.slice(), todo = [], left = [];
    rows.forEach(function (r) { (_cfqSaveable(r) ? todo : left).push(r); });
    if (!todo.length) {
      var r0 = rows[0];
      if (rows.length === 1 && r0.d && r0.d.type === 'transfer' && r0.d.from === r0.d.to)
        _cfqShowDone('<span class="cfq-done-txt cfq-done-txt--err">' + _escHtml(_t('transferSame')) + '</span>', 4000);
      return;
    }
    var saved = [];
    todo.forEach(function (r) {      // r.d đã được chụp sẵn: _renderAllViews() bên trong có thể dựng lại preview
      var tx = null;
      try { tx = _cfqCommitDraft(r.d); } catch (err) { console.error('[CashFlow] quick add failed:', err); }
      if (tx) saved.push(tx); else left.push(r);
    });
    _cfqIdxStamp = -1;               // học lại từ giao dịch mới
    if (!saved.length) { _cfqShowDone('<span class="cfq-done-txt cfq-done-txt--err">' + _escHtml(_t('cfqSaveFail')) + '</span>', 5000); return; }

    left.sort(function (a, b) { return a.i - b.i; });
    var carry = left.map(function (r) { return _cfqRowOv[r.key] ? JSON.parse(JSON.stringify(_cfqRowOv[r.key])) : null; });
    _cfqReset();
    if (left.length) {
      input.value = left.map(function (r) {
        var t = r.text;
        if (r.hdr && r.d && r.d.amount && !r.d.dateGiven) t += ' ' + r.d.d + '/' + r.d.m + '/' + r.d.y;
        return t;
      }).join('\n');
      _cfqRows(input.value).forEach(function (nr, j) { if (carry[j]) _cfqRowOv[nr.key] = carry[j]; });
    } else input.value = '';
    _cfqFit(input);
    _cfqRender();

    var ids = saved.map(function (t) { return t.id; });
    if (saved.length === 1 && !left.length) {
      var tx = saved[0], msg;
      if (tx.type === 'transfer') msg = _t('cfqSaved') + ': ' + _t('cfqTransfer') + ' ' + _formatVNFull(tx.amount) + ' · ' + _transferRouteText(tx);
      else msg = _t('cfqSaved') + ': ' + (tx.type === 'income' ? _t('cfqIncome') : _t('cfqExpense')) + ' ' + _formatVNFull(tx.amount) + ' · ' + _categoryDisplayName(tx.category, tx.type);
      _cfqShowDone('<span class="cfq-done-txt">' + _escHtml(msg) + '</span>' + _cfqUndoBtn(ids, false), 8000);
    } else {
      var out = 0, inc = 0, nt = 0, parts = [];
      saved.forEach(function (t) { if (t.type === 'income') inc += t.amount; else if (t.type === 'transfer') nt++; else out += t.amount; });
      if (out) parts.push(_t('cfqExpense') + ' ' + _formatVNFull(out));
      if (inc) parts.push(_t('cfqIncome') + ' ' + _formatVNFull(inc));
      if (nt) parts.push(_t('cfqTransfer') + ' ×' + nt);
      var m2 = _t('cfqAddedN').replace('{n}', saved.length) + (parts.length ? ' · ' + parts.join(' · ') : '');
      if (left.length) m2 += ' — ' + _t('cfqLeft').replace('{n}', left.length);
      _cfqShowDone('<span class="cfq-done-txt">' + _escHtml(m2) + '</span>' + _cfqUndoBtn(ids, true), left.length ? 12000 : 9000);
    }
    input.focus();
  }

  function _bindQuickEntry() {
    var input = _qs('#cfq-input');
    if (!input) return;
    var timer = null;
    _cfqFit(input);
    input.addEventListener('input', function () {
      _cfqFit(input);
      clearTimeout(timer);
      timer = setTimeout(_cfqRender, 90);
      var done = _cfqEl('cfq-done'); if (done) done.hidden = true;
    });
    input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;       // đang gõ dấu tiếng Việt: chưa xử lý
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); clearTimeout(timer); _cfqRender(); _cfqCommit(); return; }
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-9]$/.test(e.code)) {   // Alt+1…4: chọn nhóm gợi ý cho dòng chưa chắc đầu tiên
        clearTimeout(timer); _cfqRender();
        var fi = _cfqFirstUnsureIdx(_cfqState.rows);
        if (fi < 0) return;
        var pick = _cfqSuggest(_cfqState.rows[fi].d, 4)[+e.code.slice(5) - 1];
        if (pick) { e.preventDefault(); _cfqApplyCat(fi, pick.id); }
        return;
      }
      if (e.key === 'Escape' && input.value) { e.stopPropagation(); input.value = ''; _cfqReset(); _cfqFit(input); _cfqRender(); }
    });
    var clearBtn = _qs('#cfq-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      clearTimeout(timer);
      input.value = ''; _cfqReset(); _cfqFit(input); _cfqRender();
      input.focus();
    });
    var save = _qs('#cfq-save');
    if (save) save.addEventListener('click', function () { clearTimeout(timer); _cfqRender(); _cfqCommit(); input.focus(); });

    var box = _qs('#cfq-preview');
    if (box) {
      var refocus = function (sel) { var f = box.querySelector(sel); if (f) f.focus(); };
      box.addEventListener('change', function (e) {
        var t = e.target, item = t.closest ? t.closest('.cfq-item') : null;
        if (!item) return;
        var idx = +item.getAttribute('data-row'), r = _cfqState.rows[idx];
        if (!r || !r.d) return;
        var d = r.d, f = t.getAttribute('data-f');
        if (t.hasAttribute('data-cfq-sel')) { _cfqOff[r.key] = !t.checked; _cfqRender(); refocus('[data-cfq-sel="' + idx + '"]'); return; }
        if (f === 'cat') { _cfqSetOv(idx, { category: t.value }); d.category = t.value; d.sure = true; _cfqSettle(item); }
        else if (f === 'src') { _cfqSetOv(idx, { source: t.value }); d.source = t.value; }
        else if (f === 'date' && t.value) { _cfqSetOv(idx, { date: t.value }); var p = t.value.split('-'); d.y = +p[0]; d.m = +p[1]; d.d = +p[2]; }
        else if (f === 'from' || f === 'to') {
          var fe = item.querySelector('[data-f="from"]'), te = item.querySelector('[data-f="to"]');
          if (fe && te) _cfqSetOv(idx, { from: fe.value, to: te.value });
          _cfqRender(); refocus('.cfq-item[data-row="' + idx + '"] [data-f="' + f + '"]');
        }
      });
      box.addEventListener('click', function (e) {
        var el = e.target;
        if (!el || !el.closest) return;
        var pick = el.closest('[data-cfq-pick]');
        if (pick) { _cfqApplyCat(+pick.getAttribute('data-row'), pick.getAttribute('data-cfq-pick')); input.focus(); return; }
        var more = el.closest('[data-cfq-more]');
        if (more) {
          var ri = +more.getAttribute('data-cfq-more');
          _cfqMoreRow = _cfqMoreRow === ri ? -1 : ri;
          _cfqRender(); refocus('[data-cfq-more="' + ri + '"]');
          return;
        }
        var tb = el.closest('[data-cfq-type]');
        if (tb) {
          var ti = +tb.getAttribute('data-cfq-type'), tr = _cfqState.rows[ti];
          if (!tr || !tr.d) return;
          if (tr.d.type === 'transfer') _cfqSetOv(ti, { from: tr.d.to, to: tr.d.from });     // đổi chiều
          else _cfqSetOv(ti, { type: tr.d.type === 'income' ? 'expense' : 'income', category: null });
          _cfqRender(); refocus('[data-cfq-type="' + ti + '"]');
        }
      });
    }
    var doneBox = _qs('#cfq-done');
    if (doneBox) doneBox.addEventListener('click', function (e) {
      var u = e.target.closest ? e.target.closest('#cfq-undo') : null;
      if (!u) return;
      String(u.getAttribute('data-id') || '').split(',').forEach(function (id) { if (id) _deleteTransaction(id); });
      _cfqIdxStamp = -1;
      _cfqShowDone('<span class="cfq-done-txt">' + _escHtml(_t('cfqUndone')) + '</span>', 3000);
      input.focus();
    });
  }
  // ── QUICK ENTRY UI END ──────────────────────────────────────

  function _bindEvents() {
    // Add button
    const addBtn = _qs('#hub-cf-btn-add');
    if (addBtn) {
      addBtn.addEventListener('click', _openModal);
    }

    // Nhập nhanh một dòng
    _bindQuickEntry();

    // Export button
    const exportBtn = _qs('#hub-cf-btn-export');
    if (exportBtn) {
      exportBtn.addEventListener('click', _exportToXlsx);
    }

    // ── Hide balances toggle (display-only, remembered per browser) ──
    var _cfdHideBtn = _qs('#cfd-hide-btn');
    var _cfdRoot = _qs('#cfd-root');
    if (_cfdHideBtn && _cfdRoot) {
      var _cfdApplyHide = function (on) {
        _cfdRoot.classList.toggle('cfd--hidden', on);
        _cfdHideBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        var lbl = document.getElementById('cfd-hide-label');
        if (lbl) lbl.textContent = on ? _t('cfdShow') : _t('cfdHide');
      };
      var _cfdStored = false;
      try { _cfdStored = localStorage.getItem('hub_cf_hide_balance') === '1'; } catch (_) {}
      _cfdApplyHide(_cfdStored);
      _cfdHideBtn.addEventListener('click', function () {
        var on = !_cfdRoot.classList.contains('cfd--hidden');
        _cfdApplyHide(on);
        try { localStorage.setItem('hub_cf_hide_balance', on ? '1' : '0'); } catch (_) {}
      });
    }

    // ── Savings-rate trend: expand / collapse (remembered per browser) ──
    var _cfdTrendBtn = _qs('#cfd-trend-toggle');
    if (_cfdTrendBtn) {
      var _cfdOpen = false;
      try { _cfdOpen = localStorage.getItem('hub_cf_trend_open') === '1'; } catch (_) {}
      _cfdSetTrendOpen(_cfdOpen);
      _cfdTrendBtn.addEventListener('click', function () {
        var on = _cfdTrendBtn.getAttribute('aria-expanded') !== 'true';
        _cfdSetTrendOpen(on);
        try { localStorage.setItem('hub_cf_trend_open', on ? '1' : '0'); } catch (_) {}
      });
    }

    // ── Edit buttons (Net Worth + Savings) — delegate on dashboard grid ──
    var summaryGrid = _qs('.cfd');
    if (summaryGrid) {
      summaryGrid.addEventListener('click', function (e) {
        var btn = e.target.closest('.hub-cf-card-edit-btn');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();

        var target = btn.getAttribute('data-target');

        if (target === 'net-worth') {
          // ── Vietnamese prompt for Net Worth Target ──
          // HARD RESET METHOD: Retrieve current displayed value, calculate difference,
          // add difference to EXISTING netWorthOffset. This guarantees the final render
          // EXACTLY matches targetNumber regardless of transaction history.
          var currentNetWorthDisplayed = _computeLiveNetWorth(); // current rendered value (Bank + Cash + Uncat + offset)
          var currentVal = currentNetWorthDisplayed ? currentNetWorthDisplayed.toLocaleString('vi-VN') : '0';
          var raw = prompt('Nhập Tổng Tài Sản mục tiêu (VND):', currentVal);
          if (raw === null) return; // user cancelled — do nothing

          var clean = String(raw).replace(/[\s,.]/g, '');
          var targetNumber = parseInt(clean, 10);
          if (isNaN(targetNumber)) return;

          // Foolproof calculation:
          // difference = targetNumber - currentNetWorthDisplayed
          // new_netWorthOffset = current_netWorthOffset + difference
          var difference = targetNumber - currentNetWorthDisplayed;
          var newNetWorthOffset = (_cashFlowMeta.netWorthOffset || 0) + difference;
          _cashFlowMeta.netWorthOffset = newNetWorthOffset;

          // Persist to Firestore via HubDB
          if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
            HubDB.saveCashFlowMeta(_cashFlowMeta).catch(function (err) {
              console.error('[CashFlow] Meta persist failed:', err);
            });
          }

          updateDashboardTotals();
          _showToast('✅ Tổng Tài Sản: ' + _formatVNFull(targetNumber));

        } else if (target === 'savings') {
          // ── Vietnamese prompt for Savings Target ──
          // HARD RESET METHOD: Retrieve current displayed value, calculate difference,
          // add difference to EXISTING savingsBalance. This guarantees the final render
          // EXACTLY matches targetNumber regardless of transaction history.
          var currentSavingsDisplayed = _calcSavingsBalance(); // current rendered value (transactions + savingsBalance)
          var currentVal = currentSavingsDisplayed ? currentSavingsDisplayed.toLocaleString('vi-VN') : '0';
          var raw = prompt('Nhập số dư Tiết kiệm / Đầu tư mục tiêu (VND):', currentVal);
          if (raw === null) return; // user cancelled — do nothing

          var clean = String(raw).replace(/[\s,.]/g, '');
          var targetNumber = parseInt(clean, 10);
          if (isNaN(targetNumber)) return;

          // Foolproof calculation:
          // difference = targetNumber - currentSavingsDisplayed
          // new_savingsBalance = current_savingsBalance + difference
          var difference = targetNumber - currentSavingsDisplayed;
          var newSavingsBalance = (_cashFlowMeta.savingsBalance || 0) + difference;
          _cashFlowMeta.savingsBalance = newSavingsBalance;

          // Persist to Firestore via HubDB
          if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
            HubDB.saveCashFlowMeta(_cashFlowMeta).catch(function (err) {
              console.error('[CashFlow] Meta persist failed:', err);
            });
          }

          updateDashboardTotals();
          _showToast('✅ Tiết kiệm / Đầu tư: ' + _formatVNFull(targetNumber));

        } else if (target === 'bank') {
          // ── Vietnamese prompt for Bank Account Target ──
          // HARD RESET METHOD: Retrieve current displayed value, calculate difference,
          // add difference to EXISTING initBank. This guarantees the final render
          // EXACTLY matches targetNumber regardless of transaction history.
          var currentBankDisplayed = _calcBankBalance(); // current rendered value (transactions + initBank)
          var currentVal = currentBankDisplayed ? currentBankDisplayed.toLocaleString('vi-VN') : '0';
          var raw = prompt('Nhập số dư Ngân hàng mục tiêu (VND):', currentVal);
          if (raw === null) return; // user cancelled — do nothing

          var clean = String(raw).replace(/[\s,.]/g, '');
          var targetNumber = parseInt(clean, 10);
          if (isNaN(targetNumber)) return;

          // Foolproof calculation:
          // difference = targetNumber - currentBankDisplayed
          // new_init_bank = current_init_bank + difference
          var difference = targetNumber - currentBankDisplayed;
          var newInitBank = (_cashFlowMeta.initBank || 0) + difference;
          _cashFlowMeta.initBank = newInitBank;

          // Persist to Firestore via HubDB
          if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
            HubDB.saveCashFlowMeta(_cashFlowMeta).catch(function (err) {
              console.error('[CashFlow] Meta persist failed:', err);
            });
          }

          updateDashboardTotals();
          _showToast('✅ Số dư Ngân hàng: ' + _formatVNFull(targetNumber));

        } else if (target === 'cash') {
          // ── Vietnamese prompt for Cash Wallet Target ──
          // HARD RESET METHOD: Retrieve current displayed value, calculate difference,
          // add difference to EXISTING initCash. This guarantees the final render
          // EXACTLY matches targetNumber regardless of transaction history.
          var currentCashDisplayed = _calcCashBalance(); // current rendered value (transactions + initCash)
          var currentVal = currentCashDisplayed ? currentCashDisplayed.toLocaleString('vi-VN') : '0';
          var raw = prompt('Nhập số dư Tiền mặt mục tiêu (VND):', currentVal);
          if (raw === null) return; // user cancelled — do nothing

          var clean = String(raw).replace(/[\s,.]/g, '');
          var targetNumber = parseInt(clean, 10);
          if (isNaN(targetNumber)) return;

          // Foolproof calculation:
          // difference = targetNumber - currentCashDisplayed
          // new_init_cash = current_init_cash + difference
          var difference = targetNumber - currentCashDisplayed;
          var newInitCash = (_cashFlowMeta.initCash || 0) + difference;
          _cashFlowMeta.initCash = newInitCash;

          // Persist to Firestore via HubDB
          if (typeof HubDB !== 'undefined' && typeof HubDB.saveCashFlowMeta === 'function') {
            HubDB.saveCashFlowMeta(_cashFlowMeta).catch(function (err) {
              console.error('[CashFlow] Meta persist failed:', err);
            });
          }

          updateDashboardTotals();
          _showToast('✅ Số dư Tiền mặt: ' + _formatVNFull(targetNumber));
        }
      });
    }

    // Import button — triggers hidden file input
    const importBtn = _qs('#hub-cf-btn-import');
    const fileInput = _qs('#hub-cf-file-input');
    if (importBtn && fileInput) {
      importBtn.addEventListener('click', function () {
        fileInput.click();
      });
      fileInput.addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (file) _handleImport(file);
        // Reset so the same file can be reimported
        fileInput.value = '';
      });
    }

    // Month navigation (Ledger + Analytics breakdown)
    const prevBtn = _qs('#hub-cf-month-prev');
    const nextBtn = _qs('#hub-cf-month-next');
    if (prevBtn) {
      prevBtn.addEventListener('click', function () { _shiftMonth(-1); });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () { _shiftMonth(1); });
    }
    const analyticsPrevBtn = _qs('#hub-cf-analytics-month-prev');
    const analyticsNextBtn = _qs('#hub-cf-analytics-month-next');
    if (analyticsPrevBtn) {
      analyticsPrevBtn.addEventListener('click', function () { _shiftMonth(-1); });
    }
    if (analyticsNextBtn) {
      analyticsNextBtn.addEventListener('click', function () { _shiftMonth(1); });
    }

    // Chart filter change — re-render dashboard totals + chart
    var filterEl = _qs('#hub-cf-chart-filter');
    if (filterEl) {
      // Đồng bộ ô chọn với trạng thái thật (render() dựng lại HTML mỗi lần đổi tab, còn _chartFilter thì giữ nguyên)
      if (_chartFilter !== 'day' && _chartFilter !== 'month' && _chartFilter !== 'year') _chartFilter = 'month';
      filterEl.value = _chartFilter;
      filterEl.addEventListener('change', function () {
        _chartFilter = this.value;
        updateDashboardTotals();
        _updateChart();
      });
    }

    // Initialize heatmap toggle
    _initHeatmapToggle();

    // ── CashFlow 4-Tab Workspace Switching ──
    var CF_SUBTABS = ['ledger', 'analytics', 'planning', 'ai'];
    var subnavEl   = _qs('#cf-subnav');
    var subtabBtns = subnavEl ? Array.prototype.slice.call(subnavEl.querySelectorAll('.cf-subnav-btn')) : [];
    var cfPanels   = Array.prototype.slice.call(document.querySelectorAll('#cf-panels > .cf-panel'));

    function _switchCFSubTab(tabId, opts) {
      if (CF_SUBTABS.indexOf(tabId) === -1) tabId = 'ledger';
      try { localStorage.setItem('hub_cf_subtab', tabId); } catch (_) {}

      subtabBtns.forEach(function (btn) {
        var active = btn.getAttribute('data-subtab') === tabId;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.setAttribute('tabindex', active ? '0' : '-1');
      });

      cfPanels.forEach(function (panel) {
        panel.hidden = (panel.getAttribute('data-panel') !== tabId);
      });

      if (tabId === 'analytics') {
        requestAnimationFrame(function () {
          if (_chart && typeof _chart.resize === 'function') _chart.resize();
          _updateChart();
          _refreshHeatmap();
          _renderCategoryBreakdown();
        });
      } else if (tabId === 'planning') {
        _renderGoals();
        _refreshDebtLedger();
      }

      if (opts && opts.scroll && subnavEl && typeof subnavEl.scrollIntoView === 'function') {
        subnavEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    subtabBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        _switchCFSubTab(btn.getAttribute('data-subtab'));
      });
      btn.addEventListener('keydown', function (e) {
        var nextIdx = -1;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % subtabBtns.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + subtabBtns.length) % subtabBtns.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = subtabBtns.length - 1;
        if (nextIdx === -1) return;
        e.preventDefault();
        var targetBtn = subtabBtns[nextIdx];
        if (targetBtn) {
          _switchCFSubTab(targetBtn.getAttribute('data-subtab'));
          targetBtn.focus();
        }
      });
    });

    function _bindJumpCard(el, targetTab) {
      if (!el) return;
      el.addEventListener('click', function () {
        _switchCFSubTab(targetTab, { scroll: true });
      });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          _switchCFSubTab(targetTab, { scroll: true });
        }
      });
    }
    _bindJumpCard(_qs('#cf-debt-shortcut'), 'planning');
    _bindJumpCard(_qs('#cf-uncategorized-card'), 'ledger');

    var initialTab = 'ledger';
    try {
      var savedTab = localStorage.getItem('hub_cf_subtab');
      if (CF_SUBTABS.indexOf(savedTab) !== -1) initialTab = savedTab;
    } catch (_) {}
    _switchCFSubTab(initialTab);

    // Escape key to close modals
    _boundKeydown = function (e) {
      if (e.key === 'Escape') {
        _closeHeatmapPicker(true);
        _closeBudgetStudio();
        _closeModal();
        _closeDebtModal();
        _closeDebtHistoryModal();
        _closeDebtRecoveryModal();
      }
    };
    document.addEventListener('keydown', _boundKeydown);

    // AI Financial Advisor events
    _bindAIAdvisorEvents();

    // Pocket Debt events
    _bindDebtEvents();
    if (window.HubDotDebt) window.HubDotDebt.mount(_qs("#hub-dot-debt-panel"));

    // Listen for global language change events
    window.addEventListener('hubLanguageChanged', function (e) {
      var newLang = e.detail;
      // Update transaction modal title if open
      var modalOverlay = _qs('#hub-cf-overlay');
      if (modalOverlay && modalOverlay.style.display === 'flex') {
        var isEditing = _editingTxId !== null;
        var titleEl = _qs('#hub-cf-overlay .hub-cf-modal-title');
        if (titleEl) {
          titleEl.textContent = isEditing ? _t('modalTitleEdit') : _t('modalTitle');
        }
        modalOverlay.setAttribute('aria-label', isEditing ? _t('modalTitleEdit') : _t('modalTitle'));
      }
      // Update debt modal title if open
      var debtOverlay = _qs('#hub-cf-debt-overlay');
      if (debtOverlay && debtOverlay.style.display === 'flex') {
        var isEditingDebt = _editingDebtId !== null;
        var debtTitleEl = _qs('#hub-cf-debt-overlay .hub-cf-modal-title');
        if (debtTitleEl) {
          debtTitleEl.textContent = isEditingDebt ? _pd_t('modalTitleEdit') : _pd_t('modalTitle');
        }
        debtOverlay.setAttribute('aria-label', isEditingDebt ? _pd_t('modalTitleEdit') : _pd_t('modalTitle'));
      }
      // Update debt recovery modal if open
      var recoveryOverlay = _qs('#hub-cf-debt-recovery-overlay');
      if (recoveryOverlay && recoveryOverlay.style.display === 'flex') {
        var recoveryTitleEl = _qs('#hub-cf-debt-recovery-overlay .hub-cf-modal-title');
        if (recoveryTitleEl) {
          recoveryTitleEl.textContent = _pd_t('recoveryTitle');
        }
        recoveryOverlay.setAttribute('aria-label', _pd_t('recoveryTitle'));
        // Update select options and hint
        var cashOption = _qs('#debt-recovery-source option[value="cash"]');
        var bankOption = _qs('#debt-recovery-source option[value="bank"]');
        var hintEl = _qs('#hub-cf-debt-recovery-overlay [data-i18n="hintRecoveryNoIncome"]');
        var cancelBtn = _qs('#hub-cf-debt-recovery-btn-cancel');
        var confirmBtn = _qs('#hub-cf-debt-recovery-btn-confirm');
        var labelEl = _qs('#hub-cf-debt-recovery-overlay [data-i18n="labelRecoverySource"]');
        if (cashOption) cashOption.textContent = _pd_t('optionCash');
        if (bankOption) bankOption.textContent = _pd_t('optionBank');
        if (hintEl) hintEl.innerHTML = _pd_t('hintRecoveryNoIncome');
        if (cancelBtn) cancelBtn.textContent = _pd_t('btnCancel');
        if (confirmBtn) confirmBtn.textContent = _pd_t('btnConfirm');
        if (labelEl) labelEl.textContent = _pd_t('labelRecoverySource');
      }
    });

    // ═══════════════════════════════════════════════════════════════
    // FILTER POPOVER TOGGLE LOGIC (Unified)
    // ═══════════════════════════════════════════════════════════════

    // Helper: Close ALL filter popovers
    function _closeAllFilterPopovers() {
      var popovers = [
        _qs('#popover-filter-date'),
        _qs('#popover-filter-desc'),
        _qs('#popover-filter-cat'),
        _qs('#popover-filter-amt')
      ];
      var buttons = [
        _qs('#btn-filter-date'),
        _qs('#btn-filter-desc'),
        _qs('#btn-filter-cat'),
        _qs('#btn-filter-amt')
      ];
      popovers.forEach(function (p) { if (p) p.style.display = 'none'; });
      buttons.forEach(function (b) { if (b) b.classList.remove('active'); });
    }

    // Helper: Toggle a specific filter popover
    function _bindFilterToggle(btnId, popoverId, onOpen) {
      var btn = _qs('#' + btnId);
      var popover = _qs('#' + popoverId);
      if (!btn || !popover) return;

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var isCurrentlyOpen = popover.style.display === 'flex';
        _closeAllFilterPopovers();

        // Toggle: only open if it wasn't already open
        if (!isCurrentlyOpen) {
          if (typeof onOpen === 'function') onOpen();
          popover.style.display = 'flex';
          btn.classList.add('active');
        }
      });
    }

    // Bind all 4 filter toggles with their specific onOpen handlers
    _bindFilterToggle('btn-filter-date', 'popover-filter-date', function () {
      var dateFromInput = _qs('#filter-date-from');
      var dateToInput = _qs('#filter-date-to');
      var datePopover = _qs('#popover-filter-date');
      if (dateFromInput) dateFromInput.value = _txTableState.date.from || '';
      if (dateToInput) dateToInput.value = _txTableState.date.to || '';
      if (datePopover) {
        var sortRadio = datePopover.querySelector('input[name="filter-date-sort"][value="' + _txTableState.date.sort + '"]');
        if (sortRadio) sortRadio.checked = true;
      }
    });

    _bindFilterToggle('btn-filter-desc', 'popover-filter-desc', function () {
      var descKeywordInput = _qs('#filter-desc-keyword');
      if (descKeywordInput) descKeywordInput.value = _txTableState.description.keyword || '';
    });

    _bindFilterToggle('btn-filter-cat', 'popover-filter-cat', function () {
      _populateCategoryFilterOptions();
    });

    _bindFilterToggle('btn-filter-amt', 'popover-filter-amt', function () {
      var amtMinInput = _qs('#filter-amt-min');
      var amtMaxInput = _qs('#filter-amt-max');
      var amtPopover = _qs('#popover-filter-amt');
      if (amtMinInput) amtMinInput.value = _txTableState.amount.min || '';
      if (amtMaxInput) amtMaxInput.value = _txTableState.amount.max || '';
      if (amtPopover) {
        var sortRadio = amtPopover.querySelector('input[name="sort-amt"][value="' + (_txTableState.amount.sort || 'none') + '"]');
        if (sortRadio) sortRadio.checked = true;
      }
    });

    // Apply/Clear handlers for Date filter
    (function () {
      var datePopover = _qs('#popover-filter-date');
      var dateFromInput = _qs('#filter-date-from');
      var dateToInput = _qs('#filter-date-to');
      var dateApplyBtn = _qs('#btn-filter-date-apply');
      var dateClearBtn = _qs('#btn-filter-date-clear');

      if (dateApplyBtn) {
        dateApplyBtn.addEventListener('click', function () {
          var from = dateFromInput && dateFromInput.value ? parseInt(dateFromInput.value, 10) : null;
          var to = dateToInput && dateToInput.value ? parseInt(dateToInput.value, 10) : null;
          var sortRadio = datePopover && datePopover.querySelector('input[name="filter-date-sort"]:checked');
          var sort = sortRadio ? sortRadio.value : 'desc';

          _txTableState.date = { from: from, to: to, sort: sort };
          if (datePopover) datePopover.style.display = 'none';
          var btn = _qs('#btn-filter-date');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
      if (dateClearBtn) {
        dateClearBtn.addEventListener('click', function () {
          _txTableState.date = { from: null, to: null, sort: 'desc' };
          if (dateFromInput) dateFromInput.value = '';
          if (dateToInput) dateToInput.value = '';
          if (datePopover) {
            var defaultSortRadio = datePopover.querySelector('input[name="filter-date-sort"][value="desc"]');
            if (defaultSortRadio) defaultSortRadio.checked = true;
          }
          if (datePopover) datePopover.style.display = 'none';
          var btn = _qs('#btn-filter-date');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
    })();

    // Apply/Clear handlers for Description filter
    (function () {
      var descPopover = _qs('#popover-filter-desc');
      var descKeywordInput = _qs('#filter-desc-keyword');
      var descApplyBtn = _qs('#btn-filter-desc-apply');
      var descClearBtn = _qs('#btn-filter-desc-clear');

      if (descApplyBtn) {
        descApplyBtn.addEventListener('click', function () {
          _txTableState.description.keyword = descKeywordInput && descKeywordInput.value ? descKeywordInput.value : '';
          if (descPopover) descPopover.style.display = 'none';
          var btn = _qs('#btn-filter-desc');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
      if (descClearBtn) {
        descClearBtn.addEventListener('click', function () {
          _txTableState.description.keyword = '';
          if (descKeywordInput) descKeywordInput.value = '';
          if (descPopover) descPopover.style.display = 'none';
          var btn = _qs('#btn-filter-desc');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
    })();

    // Apply/Clear handlers for Category filter
    (function () {
      var catPopover = _qs('#popover-filter-cat');
      var catApplyBtn = _qs('#btn-filter-cat-apply');
      var catClearBtn = _qs('#btn-filter-cat-clear');

      if (catApplyBtn) {
        catApplyBtn.addEventListener('click', function () {
          var checkboxes = catPopover && catPopover.querySelectorAll('input[type="checkbox"]:checked');
          var selected = [];
          if (checkboxes) {
            checkboxes.forEach(function (cb) { selected.push(cb.value); });
          }
          _txTableState.category.selected = selected;
          if (catPopover) catPopover.style.display = 'none';
          var btn = _qs('#btn-filter-cat');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
      if (catClearBtn) {
        catClearBtn.addEventListener('click', function () {
          _txTableState.category.selected = [];
          if (catPopover) {
            var checkboxes = catPopover.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(function (cb) { cb.checked = false; });
          }
          if (catPopover) catPopover.style.display = 'none';
          var btn = _qs('#btn-filter-cat');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
    })();

    // Apply/Clear handlers for Amount filter
    (function () {
      var amtPopover = _qs('#popover-filter-amt');
      var amtMinInput = _qs('#filter-amt-min');
      var amtMaxInput = _qs('#filter-amt-max');
      var amtApplyBtn = _qs('#btn-filter-amt-apply');
      var amtClearBtn = _qs('#btn-filter-amt-clear');

      if (amtApplyBtn) {
        amtApplyBtn.addEventListener('click', function () {
          var min = amtMinInput && amtMinInput.value ? parseInt(amtMinInput.value, 10) : null;
          var max = amtMaxInput && amtMaxInput.value ? parseInt(amtMaxInput.value, 10) : null;
          var sortRadio = amtPopover && amtPopover.querySelector('input[name="sort-amt"]:checked');
          var sort = sortRadio ? sortRadio.value : null;

          _txTableState.amount = { min: min, max: max, sort: sort };
          if (amtPopover) amtPopover.style.display = 'none';
          var btn = _qs('#btn-filter-amt');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
      if (amtClearBtn) {
        amtClearBtn.addEventListener('click', function () {
          _txTableState.amount = { min: null, max: null, sort: null };
          if (amtMinInput) amtMinInput.value = '';
          if (amtMaxInput) amtMaxInput.value = '';
          if (amtPopover) {
            var defaultSortRadio = amtPopover.querySelector('input[name="sort-amt"][value="none"]');
            if (defaultSortRadio) defaultSortRadio.checked = true;
          }
          if (amtPopover) amtPopover.style.display = 'none';
          var btn = _qs('#btn-filter-amt');
          if (btn) btn.classList.remove('active');
          _refreshTransactions();
        });
      }
    })();

    // Close all popovers on outside click
    document.addEventListener('click', function (e) {
      var popovers = [
        _qs('#popover-filter-date'),
        _qs('#popover-filter-desc'),
        _qs('#popover-filter-cat'),
        _qs('#popover-filter-amt')
      ];
      var buttons = [
        _qs('#btn-filter-date'),
        _qs('#btn-filter-desc'),
        _qs('#btn-filter-cat'),
        _qs('#btn-filter-amt')
      ];
      popovers.forEach(function (p, i) {
        if (p && p.style.display === 'flex' && !p.contains(e.target) && e.target !== buttons[i]) {
          p.style.display = 'none';
          if (buttons[i]) buttons[i].classList.remove('active');
        }
      });
    });
  }

  // ============================================================
  //   MODAL LOGIC
  // ============================================================

  function _setupModal() {
    _activeTab = 'expense';

    // Tab buttons
    const tabExpense = _qs('#hub-cf-tab-expense');
    const tabIncome  = _qs('#hub-cf-tab-income');
    if (tabExpense) {
      tabExpense.addEventListener('click', function () { _switchTab('expense'); });
    }
    if (tabIncome) {
      tabIncome.addEventListener('click', function () { _switchTab('income'); });
    }
    const tabTransfer = _qs('#hub-cf-tab-transfer');
    if (tabTransfer) {
      tabTransfer.addEventListener('click', function () { _switchTab('transfer'); });
    }
    ['#hub-cf-from', '#hub-cf-to'].forEach(function (sel) {
      var el = _qs(sel);
      if (el) el.addEventListener('change', _updateTransferHint);
    });
    var _xferAmt = _qs('#hub-cf-amount');
    if (_xferAmt) _xferAmt.addEventListener('input', function () { if (_activeTab === 'transfer') _updateTransferHint(); });
    var swapBtn = _qs('#hub-cf-transfer-swap');
    if (swapBtn) {
      swapBtn.addEventListener('click', function () {
        var f = _qs('#hub-cf-from'), t = _qs('#hub-cf-to');
        if (!f || !t) return;
        var tmp = f.value; f.value = t.value; t.value = tmp;
        _updateTransferHint();
      });
    }

    // Close button
    const closeBtn = _qs('#hub-cf-modal-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', _closeModal);
    }

    // Cancel button
    const cancelBtn = _qs('#hub-cf-btn-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', _closeModal);
    }

    // Overlay backdrop click
    const overlay = _qs('#hub-cf-overlay');
    if (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) _closeModal();
      });
    }

    // Form submit
    const form = _qs('#hub-cf-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        _saveTransaction();
      });
    }

    // Populate initial category options
    _populateCategories();

    // Shorthand logic for amount input
    function applyShorthandLogic(inputId) {
      var input = _qs(inputId);
      if (!input) return;
      input.addEventListener('input', function(e) {
        var val = this.value.toLowerCase();
        if (val.endsWith('k')) {
          var num = parseFloat(val.replace('k', ''));
          if (!isNaN(num)) this.value = num * 1000;
        } else if (val.endsWith('m')) {
          var num = parseFloat(val.replace('m', ''));
          if (!isNaN(num)) this.value = num * 1000000;
        } else {
          // Strip out any non-numeric characters EXCEPT dot (for decimals before shorthand)
          this.value = this.value.replace(/[^0-9.]/g, '');
        }
      });
    }
    applyShorthandLogic('#hub-cf-amount');
  }

  function _populateCategories() {
    const select = _qs('#hub-cf-category');
    if (!select) return;

    const lang = _getCFLang();
    const categories = _activeTab === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    // Danh mục "tiết kiệm" kiểu cũ không còn để chọn khi tạo mới (dùng tab Chuyển ví);
    // chỉ giữ lại khi đang sửa một giao dịch cũ thuộc danh mục đó.
    var _editLeg = (_editingTxId && _data && _data.transactions)
      ? _data.transactions.find(function (t) { return t.id === _editingTxId; }) : null;
    var _keepSav = !!(_editLeg && _editLeg.category === 'tiet-kiem');
    var html = '';
    categories.forEach(function (cat) {
      if (cat.id === 'tiet-kiem' && !_keepSav) return;
      var label = lang === 'en' ? cat.name : (cat.nameVI || cat.name);
      html += '<option value="' + cat.id + '">' + _escHtml(label) + '</option>';
    });
    select.innerHTML = html;

    try {
      var lastCat = localStorage.getItem('hub_cf_last_category_' + _activeTab);
      if (lastCat && !window.isEditingTransactionMode) {
        var exists = Array.from(select.options).some(function(opt) { return opt.value === lastCat; });
        if (exists) select.value = lastCat;
      }
    } catch(e) {}
  }

  function _populateCategoryFilterOptions() {
    const container = _qs('#filter-cat-list');
    if (!container) return;

    const lang = _getCFLang();
    var allCats = INCOME_CATEGORIES.concat(EXPENSE_CATEGORIES).concat([TRANSFER_CATEGORY]);
    var html = '';
    allCats.forEach(function (cat) {
      var isChecked = _txTableState.category.selected.indexOf(cat.id) !== -1;
      var label = lang === 'en' ? cat.name : (cat.nameVI || cat.name);
      html += '<label class="cf-category-item">';
      html += '  <input type="checkbox" value="' + cat.id + '" class="cf-filter-cat-checkbox"' + (isChecked ? ' checked' : '') + ' />';
      html += '  <span class="cf-category-label">' + _escHtml(label) + '</span>';
      html += '</label>';
    });
    container.innerHTML = html;
  }

  /** Close all filter popovers */
  function _closeAllFilterPopovers() {
    var popovers = _container ? _container.querySelectorAll('.hub-cf-filter-popover') : [];
    popovers.forEach(function (p) { p.style.display = 'none'; });
  }

  function _switchTab(tab) {
    _activeTab = tab;
    const tabExpense = _qs('#hub-cf-tab-expense');
    const tabIncome  = _qs('#hub-cf-tab-income');

    if (tabExpense) tabExpense.classList.toggle('hub-cf-tab--active', tab === 'expense');
    if (tabIncome)  tabIncome.classList.toggle('hub-cf-tab--active', tab === 'income');
    const tabTransfer = _qs('#hub-cf-tab-transfer');
    if (tabTransfer) tabTransfer.classList.toggle('hub-cf-tab--active', tab === 'transfer');

    _populateCategories();
    _applyTransferMode(false);
  }

  /** Hiện/ẩn các ô theo tab: Chuyển ví dùng "Từ ví → Đến ví", không có nguồn tiền / hạng mục */
  function _applyTransferMode(resetDefaults) {
    var on = _activeTab === 'transfer';
    var tg = _qs('#hub-cf-transfer-group'), sg = _qs('#hub-cf-source-group'), cg = _qs('#hub-cf-category-group');
    if (tg) tg.style.display = on ? '' : 'none';
    if (sg) sg.style.display = on ? 'none' : '';
    if (cg) cg.style.display = on ? 'none' : '';
    var catEl = _qs('#hub-cf-category'), srcEl = _qs('#hub-cf-source');
    if (catEl) catEl.required = !on;
    if (srcEl) srcEl.required = !on;
    if (!on) return;
    var from = null, to = null;
    if (resetDefaults && !window.isEditingTransactionMode) {
      // Mở form mới: form.reset() đã đưa cả hai ô về "Bank" → phải chọn lại tường minh.
      // Ưu tiên cặp ví dùng lần trước (nếu hợp lệ), mặc định Bank → Savings.
      from = 'bank'; to = 'savings';
      try {
        var last = (localStorage.getItem('hub_cf_last_transfer') || '').split('>');
        if (last.length === 2 && last[0] !== last[1] &&
            TRANSFER_WALLETS.indexOf(last[0]) >= 0 && TRANSFER_WALLETS.indexOf(last[1]) >= 0) { from = last[0]; to = last[1]; }
      } catch (e) {}
    }
    _refreshTransferSelects(from, to);
  }

  function _refreshTransferSelects(fromVal, toVal) {
    var f = _qs('#hub-cf-from'), t = _qs('#hub-cf-to');
    if (!f || !t) return;
    var curF = fromVal || f.value, curT = toVal || t.value;
    var list = TRANSFER_WALLETS.slice();
    [curF, curT].forEach(function (v) { if (v && list.indexOf(v) < 0) list.push(v); });   // ví lạ từ dữ liệu cũ
    var opts = list.map(function (w) {
      return '<option value="' + w + '">' + _escHtml(_walletIcon(w) + ' ' + _walletLabel(w)) + '</option>';
    }).join('');
    f.innerHTML = opts; t.innerHTML = opts;
    f.value = list.indexOf(curF) >= 0 ? curF : 'bank';
    t.value = list.indexOf(curT) >= 0 ? curT : 'savings';
    // Hai ô không bao giờ được tự trùng nhau (trừ khi đang sửa đúng dữ liệu cũ bị trùng)
    if (f.value === t.value && !(fromVal && toVal)) {
      t.value = (f.value === 'savings') ? 'bank' : 'savings';
    }
    _updateTransferHint();
  }

  /** Số dư khả dụng của ví nguồn (khi sửa lệnh chuyển: cộng lại phần lệnh này đã trừ) */
  function _transferAvailable(wallet) {
    var bal = wallet === 'bank' ? _calcBankBalance()
            : wallet === 'cash' ? _calcCashBalance()
            : wallet === 'savings' ? _calcSavingsBalance() : null;
    if (bal === null) return null;
    if (_editingTxId && _data && Array.isArray(_data.transactions)) {
      var old = _data.transactions.find(function (x) { return x.id === _editingTxId; });
      if (old && old.type === 'transfer') {
        if (old.from === wallet) bal += Number(old.amount) || 0;
        if (old.to === wallet)   bal -= Number(old.amount) || 0;
      }
    }
    return bal;
  }

  function _updateTransferHint() {
    var f = _qs('#hub-cf-from'), t = _qs('#hub-cf-to'), h = _qs('#hub-cf-transfer-hint');
    if (!f || !t || !h) return;
    var same = f.value === t.value;
    var amtEl = _qs('#hub-cf-amount'), amt = amtEl ? (parseInt(amtEl.value, 10) || 0) : 0;
    var avail = (!same && amt > 0) ? _transferAvailable(f.value) : null;
    var low = avail !== null && amt > avail;
    h.classList.toggle('is-error', same);
    h.classList.toggle('is-warn', !same && low);
    if (same) h.textContent = _t('transferSame');
    else if (low) h.textContent = _t('transferLow').replace('{wallet}', _walletLabel(f.value)).replace('{n}', _formatVNFull(avail));
    else h.textContent = _transferRouteLabel(f.value, t.value) + ' · ' + _t('transferHint');
  }

  function _openModal() {
    const overlay = _qs('#hub-cf-overlay');
    if (!overlay) return;

    // Reset form
    const form = _qs('#hub-cf-form');
    if (form) form.reset();

    window.isEditingTransactionMode = false; // Flag for populateCategories
    _applyTransferMode(true);

    const dateInput = _qs('#hub-cf-date');
    if (dateInput) dateInput.value = _todayISO();

    // Restore Sticky Source
    try {
      var lastSource = localStorage.getItem('hub_cf_last_source');
      var sourceSelect = _qs('#hub-cf-source');
      if (lastSource && sourceSelect) {
        sourceSelect.value = lastSource;
      }
    } catch(e) {}

    overlay.style.display = 'flex';
    setTimeout(function () {
      const amountInput = _qs('#hub-cf-amount');
      if (amountInput) amountInput.focus();
    }, 150);

    // Enable keyboard navigation for transaction form
    _enableKeyboardNavigation('#hub-cf-form');
  }

  function _closeModal() {
    const overlay = _qs('#hub-cf-overlay');
    if (overlay) {
      overlay.style.display = 'none';
      // Reset edit state
      _editingTxId = null;
      const titleEl = _qs('#hub-cf-overlay .hub-cf-modal-title');
      if (titleEl) titleEl.textContent = _t('modalTitle');
      overlay.setAttribute('aria-label', _t('modalTitle'));
    }
  }

  // Update modal title when language changes
  function _updateTransactionModalTitle() {
    const overlay = _qs('#hub-cf-overlay');
    if (overlay && overlay.style.display === 'flex') {
      const isEditing = _editingTxId !== null;
      overlay.setAttribute('aria-label', isEditing ? _t('modalTitleEdit') : _t('modalTitle'));
    }
  }

  // ══════════════════════════════════════════
  // EDIT TRANSACTION MODAL LOGIC
  // ══════════════════════════════════════════

  function _openEditTransactionModal(txId) {
    const tx = _data.transactions.find(t => t.id === txId);
    if (!tx) return;

    _editingTxId = txId;

    const overlay = _qs('#hub-cf-overlay');
    if (!overlay) return;

    // PROTECT EDIT MODE: Prevent sticky defaults from overriding actual transaction data
    window.isEditingTransactionMode = true;

    // Reset form first
    const form = _qs('#hub-cf-form');
    if (form) form.reset();

    // Update modal title and aria-label
    const editTitle = _t('modalTitleEdit') || 'Sửa Giao Dịch';
    overlay.setAttribute('aria-label', editTitle);
    const titleEl = _qs('#hub-cf-overlay .hub-cf-modal-title');
    if (titleEl) titleEl.textContent = editTitle;

    // Switch to correct tab
    _switchTab(tx.type);

    // Populate fields
    const amountInput = _qs('#hub-cf-amount');
    const dateInput = _qs('#hub-cf-date');
    const descInput = _qs('#hub-cf-desc');
    const categorySelect = _qs('#hub-cf-category');
    const sourceSelect = _qs('#hub-cf-source');  // NEW

    if (amountInput) amountInput.value = tx.amount;
    if (dateInput) {
      // Format date as YYYY-MM-DD for input type="date"
      dateInput.value = tx.year + '-' + String(tx.month).padStart(2, '0') + '-' + String(tx.day).padStart(2, '0');
    }
    if (descInput) descInput.value = tx.desc || '';
    if (categorySelect) categorySelect.value = tx.category;
    if (sourceSelect) sourceSelect.value = tx.source || 'bank';  // NEW: default to 'bank'
    if (tx.type === 'transfer') _refreshTransferSelects(tx.from, tx.to);

    // Show modal
    overlay.style.display = 'flex';
    setTimeout(function () {
      if (amountInput) amountInput.focus();
    }, 150);

    // Enable keyboard navigation for transaction form
    _enableKeyboardNavigation('#hub-cf-form');
  }

  function _saveTransaction() {
    const amountStr = (_qs('#hub-cf-amount') ? _qs('#hub-cf-amount').value : '');
    const dateStr   = (_qs('#hub-cf-date') ? _qs('#hub-cf-date').value : '');
    const desc      = (_qs('#hub-cf-desc') ? _qs('#hub-cf-desc').value.trim() : '');
    const category  = (_qs('#hub-cf-category') ? _qs('#hub-cf-category').value : '');
    const source    = (_qs('#hub-cf-source') ? _qs('#hub-cf-source').value : 'bank'); // NEW

    const amount = parseInt(amountStr, 10);
    if (!amountStr || isNaN(amount) || amount <= 0) {
      _showInput('hub-cf-amount');
      return;
    }
    if (!dateStr) {
      _showInput('hub-cf-date');
      return;
    }
    if (_activeTab === 'transfer') {
      _saveTransferFromModal(amount, dateStr, desc);
      return;
    }
    if (!category) {
      _showInput('hub-cf-category');
      return;
    }
    if (!source) {
      _showInput('hub-cf-source');
      return;
    }

    const dateParts = dateStr.split('-');
    const year  = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10);
    const day   = parseInt(dateParts[2], 10);

    if (_editingTxId) {
      // EDIT MODE: Update existing transaction
      const txIndex = _data.transactions.findIndex(t => t.id === _editingTxId);
      if (txIndex !== -1) {
        var _prevTx = Object.assign({}, _data.transactions[txIndex]);
        delete _prevTx.from; delete _prevTx.to; delete _prevTx.legacyLegs;   // đổi từ chuyển ví sang thu/chi
        if (_prevTx.type === 'transfer' && _prevTx.goalId) { _glUnlinkTransfer(_prevTx); delete _prevTx.goalId; }
        _data.transactions[txIndex] = {
          ..._prevTx,
          type: _activeTab,
          amount: amount,
          year: year,
          month: month,
          day: day,
          desc: desc || '',
          category: category,
          source: source  // NEW: persist source
        };
      }
      _editingTxId = null;
    } else {
      // CREATE MODE: Add new transaction
      const tx = {
        id: _uid(),
        type: _activeTab,
        amount: amount,
        year: year,
        month: month,
        day: day,
        desc: desc || '',
        category: category,
        source: source,  // NEW: capture source
        createdAt: Date.now()
      };
      _data.transactions.push(tx);
    }

    // ── BREAK THE OFFLINE SEAL: user explicitly added data ──
    if (_isOfflineMode) { _isOfflineMode = false; }

    // --- Save Sticky Defaults ---
    try {
      localStorage.setItem('hub_cf_last_source', source);
      localStorage.setItem('hub_cf_last_category_' + _activeTab, category);
    } catch(e) {}

    _debouncedPersist();
    _closeModal();
    _renderAllViews();
    _updateChart();

    // If the TX month matches the viewing month, ledger updates naturally
    // If not, switch to the TX's month
    if (year !== _currentMonth.year || month !== _currentMonth.month) {
      _currentMonth.year = year;
      _currentMonth.month = month;
    }

    _renderAllViews();
  }

  function _saveTransferFromModal(amount, dateStr, desc) {
    var fromEl = _qs('#hub-cf-from'), toEl = _qs('#hub-cf-to');
    var from = fromEl ? fromEl.value : '', to = toEl ? toEl.value : '';
    if (!from || !to || from === to) {
      _updateTransferHint();
      _showInput('hub-cf-to');
      return;
    }
    var dp = dateStr.split('-');
    var year = parseInt(dp[0], 10), month = parseInt(dp[1], 10), day = parseInt(dp[2], 10);

    if (_editingTxId) {
      var idx = _data.transactions.findIndex(function (t) { return t.id === _editingTxId; });
      if (idx !== -1) {
        var old = _data.transactions[idx];
        var next = {
          id: old.id, type: 'transfer', amount: amount, year: year, month: month, day: day,
          desc: desc || '', category: TRANSFER_CATEGORY.id, from: from, to: to,
          createdAt: old.createdAt || Date.now()
        };
        if (old.goalId && old.type === 'transfer') next.goalId = old.goalId;
        if (old.legacyLegs) next.legacyLegs = old.legacyLegs;
        _data.transactions[idx] = next;
        _glSyncFromTransfer(next);
      }
      _editingTxId = null;
    } else {
      _createTransfer({ amount: amount, iso: dateStr, desc: desc, from: from, to: to });
    }

    if (_isOfflineMode) { _isOfflineMode = false; }
    try { localStorage.setItem('hub_cf_last_transfer', from + '>' + to); } catch (e) {}

    _debouncedPersist();
    _closeModal();
    if (year !== _currentMonth.year || month !== _currentMonth.month) {
      _currentMonth.year = year;
      _currentMonth.month = month;
    }
    _renderAllViews();
    _updateChart();
  }

  function _deleteTransaction(txId) {
    var idx = -1;
    for (var i = 0; i < _data.transactions.length; i++) {
      if (_data.transactions[i].id === txId) { idx = i; break; }
    }
    if (idx === -1) return;

    var _removed = _data.transactions[idx];
    if (_removed && _removed.type === 'transfer' && _removed.goalId) _glUnlinkTransfer(_removed);
    _data.transactions.splice(idx, 1);
    _debouncedPersist();
    _renderAllViews();
    _updateChart();
  }

  // ══════════════════════════════════════════════════════════════
  // DEBT OPERATIONS
  // ══════════════════════════════════════════════════════════════

  /** Ghi giao dịch "Cho vay" (chi) trừ vào ví bank/cash. Trả về tx hoặc null nếu không trừ ví. */
  function _createLendTx(debt, source) {
    if (source !== 'bank' && source !== 'cash') return null;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(debt.dateBorrowed || '');
    var now = new Date();
    var tx = {
      id: _uid(),
      type: 'expense',
      amount: Number(debt.amount),
      year: m ? +m[1] : now.getFullYear(),
      month: m ? +m[2] : now.getMonth() + 1,
      day: m ? +m[3] : now.getDate(),
      desc: _pd_t('descLend') + debt.debtorName + (debt.note ? ' - ' + debt.note : ''),
      category: 'cho-vay',   // "💸 Cho vay" — chuyển tài sản, KHÔNG tính vào Chi tiêu
      source: source,
      createdAt: Date.now()
    };
    _data.transactions.push(tx);
    return tx;
  }

  function _addDebt(debtorName, amount, dateBorrowed, expectedReturnDate, note, opts) {
    _ensureDebtData();
    opts = opts || {};

    var debt = {
      id: _generateDebtId(),
      debtorName: debtorName.trim(),
      amount: Number(amount),
      dateBorrowed: dateBorrowed,
      expectedReturnDate: expectedReturnDate,
      status: 'pending',
      note: note ? note.trim() : '',
      createdAt: Date.now(),
      lendSource: opts.lendSource || 'none',
      interestType: opts.interestType || 'pct',
      interestValue: Number(opts.interestValue) || 0,
      interestAmount: _calcInterest(amount, opts.interestType, opts.interestValue)
    };

    // Trừ tiền ví khi cho vay
    var lendTx = _createLendTx(debt, debt.lendSource);
    if (lendTx) debt.lendTxId = lendTx.id;

    _data.debts.push(debt);
    _debouncedPersist();
    _refreshDebtSummary();
    _refreshDebtLedger();
    if (lendTx) { _renderAllViews(); _updateChart(); }

    _showToast(_pd_t('toastDebtAdded')
      .replace('{name}', debt.debtorName)
      .replace('{amount}', _formatVND(debt.amount)));
    if (lendTx) {
      _showToast(_pd_t('toastLentFrom')
        .replace('{amount}', _formatVND(debt.amount))
        .replace('{wallet}', debt.lendSource === 'cash' ? _pd_t('dlLendCash') : _pd_t('dlLendBank')));
    }
  }

  function _markDebtPaid(debtId) {
    var debt = _data.debts.find(function (d) { return d.id === debtId; });
    if (!debt) return;

    // (Bỏ confirm() của trình duyệt: hộp "Thu nợ" bên dưới đã là bước xác nhận, và có Hoàn tác sau khi lưu)

    // Store debtId for the recovery modal to use
    window.currentDebtRecoveryId = debtId;

    // Show the custom Debt Recovery modal (mặc định thu về đúng ví đã trừ + lãi đã hẹn)
    var overlay = _qs('#hub-cf-debt-recovery-overlay');
    if (overlay) {
      var srcSel = _qs('#debt-recovery-source');
      if (srcSel) srcSel.value = (debt.lendSource === 'cash' || debt.lendSource === 'bank') ? debt.lendSource : 'bank';
      var intInput = _qs('#debt-recovery-interest');
      if (intInput) intInput.value = String(Number(debt.interestAmount) || 0);
      _updateRecoveryTotal();
      overlay.style.display = 'flex';
      // Focus the select dropdown
      setTimeout(function () {
        var selectEl = _qs('#debt-recovery-source');
        if (selectEl) selectEl.focus();
      }, 150);
    }
  }

  function _readRecoveryInterest() {
    var el = _qs('#debt-recovery-interest');
    var v = el ? Number(String(el.value).replace(/[^0-9.]/g, '')) : 0;
    return isFinite(v) && v > 0 ? Math.round(v) : 0;
  }

  function _updateRecoveryTotal() {
    var el = _qs('#debt-recovery-total');
    if (!el) return;
    var debt = _data.debts.find(function (d) { return d.id === window.currentDebtRecoveryId; });
    if (!debt) { el.textContent = ''; return; }
    var interest = _readRecoveryInterest();
    el.textContent = _pd_t('recoveryTotal')
      .replace('{principal}', _formatVND(debt.amount))
      .replace('{interest}', _formatVND(interest))
      .replace('{total}', _formatVND(Number(debt.amount) + interest));
  }

  function _executeDebtRecovery(targetSource) {
    var debtId = window.currentDebtRecoveryId;
    if (!debtId) return;

    var debt = _data.debts.find(function (d) { return d.id === debtId; });
    if (!debt) return;

    var interest = _readRecoveryInterest();

    debt.status = 'paid';
    debt.paidAt = Date.now();
    debt.interestPaid = interest;
    debt.paidSource = targetSource;
    _debouncedPersist();
    _refreshDebtSummary();
    _refreshDebtLedger();

    _showToast(_pd_t('toastDebtPaid')
      .replace('{name}', debt.debtorName)
      .replace('{amount}', _formatVND(debt.amount)));

    var now = new Date();
    // Auto-generate recovery transaction with category "🤝 Thu nợ" (tiền gốc)
    // This is an asset transfer, NOT revenue — excluded from global Income
    var tx = {
      id: _uid(),
      type: 'income',
      amount: Number(debt.amount),
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      desc: 'Thu nợ: ' + debt.debtorName + (debt.note ? ' - ' + debt.note : ''),
      category: 'thu-no', // "🤝 Thu nợ" — excluded from global Income
      source: targetSource,
      createdAt: Date.now()
    };
    _data.transactions.push(tx);
    var txIds = [tx.id];

    // Tiền lãi = thu nhập thật → ghi riêng vào "Thu nhập khác"
    if (interest > 0) {
      var itx = {
        id: _uid(),
        type: 'income',
        amount: interest,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: now.getDate(),
        desc: _pd_t('descInterest') + debt.debtorName,
        category: 'thu-nhap-khac',
        source: targetSource,
        createdAt: Date.now()
      };
      _data.transactions.push(itx);
      txIds.push(itx.id);
    }

    _debouncedPersist();
    _renderAllViews(); // Updates dashboard totals, ledger, chart
    _updateChart();
    _dlShowUndo({ kind: 'paid', debtId: debt.id, txIds: txIds },
      _pd_t('dlPaidDone').replace('{amount}', _formatVND(Number(debt.amount) + interest)).replace('{name}', debt.debtorName), 8000);

    var walletLabel = targetSource === 'cash' ? _pd_t('optionCash') : _pd_t('optionBank');
    _showToast(_pd_t('toastRecoveryDone')
      .replace('{amount}', _formatVND(Number(debt.amount) + interest))
      .replace('{wallet}', walletLabel));

    // Clear the temp variable
    window.currentDebtRecoveryId = null;
  }

  function _addDebtCollectionToIncome(debt) {
    var tx = {
      id: _uid(),
      type: 'income',
      amount: Number(debt.amount),
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      day: new Date().getDate(),
      desc: 'Thu nợ từ ' + debt.debtorName + (debt.note ? ' - ' + debt.note : ''),
      category: 'thu-nhap-khac',
      createdAt: Date.now()
    };

    _data.transactions.push(tx);
    _debouncedPersist();
    _renderAllViews();
    _updateChart();

    _showToast(_pd_t('toastIncomeAdded').replace('{name}', debt.debtorName));
  }

  function _deleteDebt(debtId) {
    var debt = _data.debts.find(function (d) { return d.id === debtId; });
    if (!debt) return;

    var idx = _data.debts.findIndex(function (d) { return d.id === debtId; });
    if (idx === -1) return;

    // Khoản còn đang chờ thu bị xóa = ghi nhầm → hoàn lại tiền vào ví (xóa giao dịch "Cho vay")
    var removedTx = null;
    if (_getDebtStatus(debt) !== 'paid' && debt.lendTxId) {
      var ti = _data.transactions.findIndex(function (t) { return t.id === debt.lendTxId; });
      if (ti !== -1) removedTx = _data.transactions.splice(ti, 1)[0];
    }

    _data.debts.splice(idx, 1);
    _debouncedPersist();
    _refreshDebtSummary();
    _refreshDebtLedger();
    if (removedTx) { _renderAllViews(); _updateChart(); }

    // Hoàn tác trong 8 giây (thay cho hộp xác nhận)
    _dlShowUndo({ kind: 'delete', debt: debt, index: idx, tx: removedTx }, _pd_t('dlDeleted').replace('{name}', debt.debtorName), 8000);
  }

  function _showInput(sel) {
    var el = _qs(sel);
    if (!el) return;
    el.style.borderColor = 'var(--danger)';
    el.style.animation = 'none';
    el.offsetHeight; // reflow
    el.focus();
    setTimeout(function () { el.style.borderColor = ''; }, 1500);
  }

  // ============================================================
  //   IMPORT FROM .XLSX (Strict Overwrite — no merge, no dedup)
  // ============================================================

  /**
   * Read an Excel workbook from a File object. The Excel file is the
   * ABSOLUTE source of truth — it REPLACES the entire transactions array
   * and overwrites Firestore completely.
   *
   * NaN Guard: any row with a missing/invalid day, month, or amount is
   * SKIPPED silently to prevent 'NaN/2026' labels on the chart.
   *
   * Expected column layout per row:
   *   Ngày | Tháng | Mô tả | Hạng mục | Số tiền
   *
   * Sheet name determines type:
   *   - Contains "Income" or "Thu"  → type 'income'
   *   - Contains "Expense" or "Chi" → type 'expense'
   *   - Otherwise → type 'expense'
   *
   * @param {File} file — XLSX file from <input type="file" />
   */
  async function _handleImport(file) {
    if (typeof XLSX === 'undefined') {
      _showStatusMsg(_t('importNotLoaded'));
      return;
    }

    try {
      // ── 1. Đọc workbook ──
      var buffer = await file.arrayBuffer();
      var wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });

      // ── 2. Đọc từng sheet theo TÊN CỘT (hiểu cả file mới và file xuất kiểu cũ) ──
      var sheetsData = wb.SheetNames.map(function (name) {
        return { name: name, rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1 }) };
      });
      var parsed = _parseImportSheets(sheetsData, {
        defaultYear: _currentMonth ? _currentMonth.year : new Date().getFullYear(),
        uid: _uid,
        now: Date.now()
      });
      if (!_catLookupExpense) _catLookupExpense = _buildCategoryLookup(EXPENSE_CATEGORIES, 'expense');
      var extras = _parseImportExtras(sheetsData, {
        genDebtId: _generateDebtId, genGoalId: function () { return _glId('goal'); }, genContribId: function () { return _glId('c'); },
        catLookup: function (label) { var k = _catKey(label); return Object.prototype.hasOwnProperty.call(_catLookupExpense, k) ? _catLookupExpense[k] : ''; },
        defaultKind: _bgDefaultKind,
        prevGoals: _glEnsure()
      });
      var importedTxs = parsed.transactions;
      var skippedRows = parsed.skippedRows;
      var skippedSheets = parsed.skippedSheets.filter(function (n) {
        return ['muc tieu', 'dong gop muc tieu', 'ngan sach', 'so du thang', 'thiet lap', 'cong no'].indexOf(_xlNorm(n)) === -1;
      });
      var hasExtras = extras.debts || extras.goals || extras.budgetPlans || extras.settings || extras.snapshots;

      if (importedTxs.length === 0 && !hasExtras) {
        _showStatusMsg(_t('importNoRows') + ' ' + skippedRows + ' ' + _t('importRowsInvalid'));
        return;
      }

      // ── 3. Bản sao dự phòng dữ liệu hiện tại (để khôi phục nếu nhập nhầm file) ──
      try { localStorage.setItem(IMPORT_BACKUP_KEY, JSON.stringify({ at: Date.now(), data: _data, meta: _cashFlowMeta })); } catch (_) {}

      // ═══ 4. GHI ĐÈ từng phần có trong file & lưu ═══
      if (importedTxs.length > 0) {
        _normalizeCategories(importedTxs);
        _data.transactions = importedTxs;
      }
      if (extras.debts) _data.debts = extras.debts;
      if (extras.goals) _data.goals = extras.goals;          // phải gán trước khi gộp lệnh chuyển ví (để nối lại mã giao dịch)
      if (extras.snapshots) _data.balanceSnapshots = extras.snapshots;
      if (extras.settings && typeof extras.settings.startingBalance === 'number') _data.startingBalance = extras.settings.startingBalance;
      var metaChanged = false;
      if (extras.budgetPlans) { _cashFlowMeta.budgetPlans = extras.budgetPlans; _cashFlowMeta.dailyLimits = extras.dailyLimits || {}; metaChanged = true; }
      if (extras.settings) {
        ['initBank', 'initCash', 'netWorthOffset', 'savingsBalance'].forEach(function (k) {
          if (typeof extras.settings[k] === 'number') { _cashFlowMeta[k] = extras.settings[k]; metaChanged = true; }
        });
      }
      _migrateSavingsLegs();   // file Excel lưu mỗi lệnh chuyển ví thành hai dòng → gộp lại (đồng thời nối lại mục tiêu)

      // Liên kết không còn trỏ tới giao dịch nào thì bỏ để dữ liệu sạch
      var ids = {}; _data.transactions.forEach(function (t) { ids[t.id] = 1; });
      if (extras.goals) _glEnsure().forEach(function (g) {
        (g.contribs || []).forEach(function (c) { c.txIds = (c.txIds || []).filter(function (id) { return ids[id]; }); });
        _glRecheckStatus(g);
      });
      if (extras.debts) _data.debts.forEach(function (d) { if (d.lendTxId && !ids[d.lendTxId]) delete d.lendTxId; });
      _glBackup();
      _isDataLoaded = true;

      // ── Người dùng chủ động nhập → gỡ chế độ offline ──
      if (_isOfflineMode) { _isOfflineMode = false; }

      await _persist();
      if (metaChanged) await _persistMeta();

      // ═══ 5. LÀM MỚI GIAO DIỆN ═══
      _renderAllViews();
      _updateChart();

      var vi = _getCFLang() !== 'en', parts = [];
      if (importedTxs.length) parts.push(importedTxs.length + (vi ? ' giao dịch' : ' transactions'));
      if (extras.debts) parts.push(extras.debts.length + (vi ? ' khoản nợ' : ' debts'));
      if (extras.goals) parts.push(extras.goals.length + (vi ? ' mục tiêu (' + (extras.counts.contribs || 0) + ' lần nạp/rút)' : ' goals (' + (extras.counts.contribs || 0) + ' contributions)'));
      if (extras.budgetPlans) parts.push((extras.counts.budgets || 0) + (vi ? ' dòng ngân sách' : ' budget lines'));
      if (extras.settings && extras.counts.settings) parts.push(vi ? 'thiết lập số dư' : 'balance settings');
      var msg = (vi ? 'Đã nhập: ' : 'Imported: ') + parts.join(' · ') + (vi ? ' (đã thay thế phần tương ứng).' : ' (replaced the matching data).');
      if (skippedRows > 0) msg += ' ' + _t('importSkipped') + ' ' + skippedRows + ' ' + _t('importInvalidRows');
      if (skippedSheets.length > 0) msg += ' ' + _t('importSkippedSheets') + ' ' + skippedSheets.join(', ');
      var el = _showStatusMsg(msg);
      setTimeout(function () { if (el) el.style.display = 'none'; }, 7000);

    } catch (e) {
      console.error('[CashFlow] Import failed:', e);
      _showStatusMsg(_t('importFailed'));
    }
  }

  // ============================================================
  //   EXPORT TO .XLSX
  // ============================================================

  // ==== XLSX-CORE-BEGIN ====================================================
  //   XLSX WRITER (không phụ thuộc thư viện) + BỘ DỰNG BÁO CÁO CASHFLOW
  //   ---------------------------------------------------------------------
  //   Vì sao tự viết? SheetJS bản miễn phí chỉ ghi được dữ liệu thô, không có
  //   màu sắc / bảng Excel / định dạng có điều kiện / biểu đồ. Phần này tự dựng
  //   file .xlsx (OOXML + zip) nên chạy offline, không cần CDN.
  //   Mọi hàm ở đây là hàm thuần (không đụng DOM) để dễ kiểm thử.
  // ==========================================================================

  // ── ZIP (store, không nén) ──
  var _xlCrcTable = null;
  function _xlCrc32(bytes) {
    if (!_xlCrcTable) {
      _xlCrcTable = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        _xlCrcTable[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = _xlCrcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function _xlZip(entries) {
    var enc = new TextEncoder();
    var now = new Date();
    var dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    var dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    var parts = [], central = [], offset = 0, cdSize = 0;

    entries.forEach(function (e) {
      var name = enc.encode(e.name);
      var data = typeof e.data === 'string' ? enc.encode(e.data) : e.data;
      var crc = _xlCrc32(data);

      var lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
      lh.set(name, 30);
      parts.push(lh, data);

      var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      ch.set(name, 46);
      central.push(ch);

      offset += lh.length + data.length;
      cdSize += ch.length;
    });

    var eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);

    var all = parts.concat(central, [eocd]);
    var total = 0; all.forEach(function (p) { total += p.length; });
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }

  // ── XML helpers ──
  function _xlEsc(s) {
    return String(s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function _xlColName(n) {              // 1 → A, 27 → AA
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function _xlAddr(r, c) { return _xlColName(c) + r; }
  function _xlRange(r1, c1, r2, c2) { return _xlAddr(r1, c1) + ':' + _xlAddr(r2, c2); }
  function _xlSerial(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000) + 25569; }   // ngày Excel
  function _xlFromSerial(n) {
    var d = new Date(Math.round((n - 25569) * 86400000));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }

  // ── Style book: dedupe font/fill/border/numFmt/xf ──
  function _xlStyleBook() {
    var fonts = [], fills = [], borders = [], nfs = [], xfs = [], dxfs = [];
    var fm = {}, flm = {}, bm = {}, nm = {}, xm = {}, dm = {};
    function put(arr, map, key, xml) { if (map[key] === undefined) { map[key] = arr.length; arr.push(xml); } return map[key]; }
    function rgb(c) { return 'FF' + String(c).replace('#', '').toUpperCase(); }

    function fontXml(f) {
      f = f || {};
      return '<font>' + (f.b ? '<b/>' : '') + (f.i ? '<i/>' : '') + (f.u ? '<u/>' : '') +
        '<sz val="' + (f.sz || 10) + '"/><color rgb="' + rgb(f.color || '1F2937') + '"/>' +
        '<name val="' + (f.name || 'Arial') + '"/><family val="2"/></font>';
    }
    function fillXml(c) {
      return '<fill><patternFill patternType="solid"><fgColor rgb="' + rgb(c) + '"/><bgColor indexed="64"/></patternFill></fill>';
    }
    function borderXml(b) {
      function side(tag, s) { return s ? '<' + tag + ' style="' + s[0] + '"><color rgb="' + rgb(s[1]) + '"/></' + tag + '>' : '<' + tag + '/>'; }
      b = b || {};
      return '<border>' + side('left', b.l) + side('right', b.r) + side('top', b.t) + side('bottom', b.b) + '<diagonal/></border>';
    }

    // vị trí 0 bắt buộc là mặc định
    put(fonts, fm, JSON.stringify({}), fontXml({}));
    put(fills, flm, 'none', '<fill><patternFill patternType="none"/></fill>');
    put(fills, flm, 'gray125', '<fill><patternFill patternType="gray125"/></fill>');
    put(borders, bm, '{}', borderXml({}));
    xfs.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'); xm['{}'] = 0;

    return {
      /** Đăng ký 1 kiểu ô, trả về chỉ số xf */
      xf: function (o) {
        o = o || {};
        var key = JSON.stringify(o);
        if (xm[key] !== undefined) return xm[key];
        var fontId = put(fonts, fm, JSON.stringify(o.font || {}), fontXml(o.font));
        var fillId = o.fill ? put(fills, flm, 'f' + o.fill, fillXml(o.fill)) : 0;
        var borderId = o.border ? put(borders, bm, JSON.stringify(o.border), borderXml(o.border)) : 0;
        var numFmtId = 0;
        if (o.fmt) {
          if (nm[o.fmt] === undefined) { nm[o.fmt] = 164 + nfs.length; nfs.push({ id: 164 + nfs.length, code: o.fmt }); }
          numFmtId = nm[o.fmt];
        }
        var al = o.al ? '<alignment' +
          (o.al.h ? ' horizontal="' + o.al.h + '"' : '') + (o.al.v ? ' vertical="' + o.al.v + '"' : '') +
          (o.al.wrap ? ' wrapText="1"' : '') + (o.al.indent ? ' indent="' + o.al.indent + '"' : '') + '/>' : '';
        var xml = '<xf numFmtId="' + numFmtId + '" fontId="' + fontId + '" fillId="' + fillId + '" borderId="' + borderId +
          '" xfId="0"' + (numFmtId ? ' applyNumberFormat="1"' : '') + ' applyFont="1"' + (fillId ? ' applyFill="1"' : '') +
          (borderId ? ' applyBorder="1"' : '') + (al ? ' applyAlignment="1">' + al + '</xf>' : '/>');
        xfs.push(xml);
        xm[key] = xfs.length - 1;
        return xm[key];
      },
      /** Kiểu cho định dạng có điều kiện (dxf) */
      dxf: function (o) {
        var key = JSON.stringify(o);
        if (dm[key] !== undefined) return dm[key];
        var xml = '<dxf>' +
          (o.font ? '<font>' + (o.font.b ? '<b/>' : '') + (o.font.i ? '<i/>' : '') + (o.font.color ? '<color rgb="' + rgb(o.font.color) + '"/>' : '') + '</font>' : '') +
          (o.fill ? '<fill><patternFill patternType="solid"><fgColor rgb="' + rgb(o.fill) + '"/><bgColor rgb="' + rgb(o.fill) + '"/></patternFill></fill>' : '') +
          '</dxf>';
        dxfs.push(xml);
        dm[key] = dxfs.length - 1;
        return dm[key];
      },
      toXml: function () {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          (nfs.length ? '<numFmts count="' + nfs.length + '">' + nfs.map(function (n) { return '<numFmt numFmtId="' + n.id + '" formatCode="' + _xlEsc(n.code) + '"/>'; }).join('') + '</numFmts>' : '') +
          '<fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts>' +
          '<fills count="' + fills.length + '">' + fills.join('') + '</fills>' +
          '<borders count="' + borders.length + '">' + borders.join('') + '</borders>' +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          '<cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs>' +
          '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
          '<dxfs count="' + dxfs.length + '">' + dxfs.join('') + '</dxfs>' +
          '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>' +
          '</styleSheet>';
      }
    };
  }

  // ── Shared strings ──
  function _xlSharedStrings() {
    var list = [], map = {}, count = 0;
    return {
      idx: function (s) {
        s = String(s); count++;
        if (map[s] === undefined) { map[s] = list.length; list.push(s); }
        return map[s];
      },
      toXml: function () {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + count + '" uniqueCount="' + list.length + '">' +
          list.map(function (s) {
            var sp = /^\s|\s$|\n/.test(s) ? ' xml:space="preserve"' : '';
            return '<si><t' + sp + '>' + _xlEsc(s) + '</t></si>';
          }).join('') + '</sst>';
      }
    };
  }

  // ── Sheet model ──
  function _xlSheet(name) {
    return {
      name: name, rows: {}, merges: [], cols: [], rowHt: {}, cf: [], dv: [], tables: [], links: [], charts: [],
      freeze: null, breaks: [], grid: true, tab: null, landscape: false, fit: false, titles: null, selected: false, zoom: 100,
      /** v: number | string | {f: 'công thức', v: kết quả đã tính} | null */
      put: function (r, c, v, s) {
        (this.rows[r] = this.rows[r] || {})[c] = { v: v, s: s || 0 };
      },
      /** Tô style cho cả vùng (kể cả vùng gộp) để viền/màu nền hiện đủ */
      fillRange: function (r1, c1, r2, c2, s) {
        for (var r = r1; r <= r2; r++) for (var c = c1; c <= c2; c++) {
          if (!(this.rows[r] && this.rows[r][c])) this.put(r, c, null, s);
        }
      },
      merge: function (r1, c1, r2, c2) { this.merges.push(_xlRange(r1, c1, r2, c2)); },
      width: function (c, w) { this.cols.push({ min: c, max: c, w: w }); },
      height: function (r, h) { this.rowHt[r] = h; }
    };
  }

  function _xlSheetXml(ws, sst, relIds) {
    var rowNums = Object.keys(ws.rows).map(Number).sort(function (a, b) { return a - b; });
    var maxR = 1, maxC = 1;
    var sd = '';
    rowNums.forEach(function (r) {
      var cols = Object.keys(ws.rows[r]).map(Number).sort(function (a, b) { return a - b; });
      if (r > maxR) maxR = r;
      var ht = ws.rowHt[r] ? ' ht="' + ws.rowHt[r] + '" customHeight="1"' : '';
      sd += '<row r="' + r + '"' + ht + '>';
      cols.forEach(function (c) {
        if (c > maxC) maxC = c;
        var cell = ws.rows[r][c], v = cell.v, a = _xlAddr(r, c), s = cell.s ? ' s="' + cell.s + '"' : '';
        if (v === null || v === undefined || v === '') sd += '<c r="' + a + '"' + s + '/>';
        else if (typeof v === 'number') sd += '<c r="' + a + '"' + s + '><v>' + (isFinite(v) ? v : 0) + '</v></c>';
        else if (typeof v === 'string') sd += '<c r="' + a + '"' + s + ' t="s"><v>' + sst.idx(v) + '</v></c>';
        else if (v && v.f !== undefined) {
          var isStr = typeof v.v === 'string';
          sd += '<c r="' + a + '"' + s + (isStr ? ' t="str"' : '') + '><f>' + _xlEsc(v.f) + '</f>' +
            (v.v === undefined || v.v === null ? '' : '<v>' + (isStr ? _xlEsc(v.v) : (isFinite(v.v) ? v.v : 0)) + '</v>') + '</c>';
        }
      });
      sd += '</row>';
    });
    ws.cols.forEach(function (c) { if (c.max > maxC) maxC = c.max; });

    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
    x += '<sheetPr>' + (ws.tab ? '<tabColor rgb="FF' + ws.tab + '"/>' : '') + (ws.fit ? '<pageSetUpPr fitToPage="1"/>' : '') + '</sheetPr>';
    x += '<dimension ref="A1:' + _xlAddr(maxR, maxC) + '"/>';
    x += '<sheetViews><sheetView workbookViewId="0"' + (ws.grid ? '' : ' showGridLines="0"') + (ws.selected ? ' tabSelected="1"' : '') +
      (ws.zoom !== 100 ? ' zoomScale="' + ws.zoom + '" zoomScaleNormal="' + ws.zoom + '"' : '') + '>';
    if (ws.freeze) {
      var fr = ws.freeze;   // {row, col}  → số dòng/cột cố định
      var tl = _xlAddr(fr.row + 1, (fr.col || 0) + 1);
      x += '<pane ' + (fr.col ? 'xSplit="' + fr.col + '" ' : '') + 'ySplit="' + fr.row + '" topLeftCell="' + tl + '" activePane="' + (fr.col ? 'bottomRight' : 'bottomLeft') + '" state="frozen"/>' +
        '<selection pane="' + (fr.col ? 'bottomRight' : 'bottomLeft') + '" activeCell="' + tl + '" sqref="' + tl + '"/>';
    }
    x += '</sheetView></sheetViews>';
    x += '<sheetFormatPr defaultRowHeight="15"/>';
    if (ws.cols.length) {
      x += '<cols>' + ws.cols.slice().sort(function (a, b) { return a.min - b.min; }).map(function (c) {
        return '<col min="' + c.min + '" max="' + c.max + '" width="' + c.w + '" customWidth="1"/>';
      }).join('') + '</cols>';
    }
    x += '<sheetData>' + sd + '</sheetData>';
    if (ws.merges.length) x += '<mergeCells count="' + ws.merges.length + '">' + ws.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>';

    var prio = 1;
    ws.cf.forEach(function (g) {
      x += '<conditionalFormatting sqref="' + g.ref + '">';
      g.rules.forEach(function (r) {
        if (r.type === 'dataBar') {
          x += '<cfRule type="dataBar" priority="' + (prio++) + '"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FF' + r.color + '"/></dataBar></cfRule>';
        } else if (r.type === 'expression') {
          x += '<cfRule type="expression" dxfId="' + r.dxf + '" priority="' + (prio++) + '"><formula>' + _xlEsc(r.formula) + '</formula></cfRule>';
        }
      });
      x += '</conditionalFormatting>';
    });

    if (ws.dv.length) {
      x += '<dataValidations count="' + ws.dv.length + '">' + ws.dv.map(function (d) {
        return '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"' +
          (d.title ? ' errorTitle="' + _xlEsc(d.title) + '"' : '') + (d.error ? ' error="' + _xlEsc(d.error) + '"' : '') +
          (d.prompt ? ' promptTitle="' + _xlEsc(d.promptTitle || '') + '" prompt="' + _xlEsc(d.prompt) + '"' : '') +
          ' sqref="' + d.ref + '"><formula1>' + _xlEsc(d.list) + '</formula1></dataValidation>';
      }).join('') + '</dataValidations>';
    }
    if (ws.links.length) {
      x += '<hyperlinks>' + ws.links.map(function (l) {
        return '<hyperlink ref="' + l.ref + '" location="' + _xlEsc(l.loc) + '" display="' + _xlEsc(l.text) + '"/>';
      }).join('') + '</hyperlinks>';
    }
    x += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>';
    x += '<pageSetup paperSize="9" orientation="' + (ws.landscape ? 'landscape' : 'portrait') + '"' + (ws.fit ? ' fitToWidth="1" fitToHeight="0"' : '') + '/>';
    x += '<headerFooter><oddFooter>&amp;L&amp;8CashFlow&amp;C&amp;8&amp;A&amp;R&amp;8Trang &amp;P / &amp;N</oddFooter></headerFooter>';
    if (ws.breaks && ws.breaks.length) x += '<rowBreaks count="' + ws.breaks.length + '" manualBreakCount="' + ws.breaks.length + '">' + ws.breaks.map(function (b) { return '<brk id="' + b + '" max="16383" man="1"/>'; }).join('') + '</rowBreaks>';
    if (relIds.drawing) x += '<drawing r:id="' + relIds.drawing + '"/>';
    if (ws.tables.length) x += '<tableParts count="' + ws.tables.length + '">' + relIds.tables.map(function (id) { return '<tablePart r:id="' + id + '"/>'; }).join('') + '</tableParts>';
    x += '</worksheet>';
    return x;
  }

  // ── Biểu đồ cột / thanh (OOXML chart) ──
  function _xlChartXml(spec) {
    function txPr(sz, color, bold) {
      return '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="' + sz + '" b="' + (bold ? 1 : 0) + '"><a:solidFill><a:srgbClr val="' + color +
        '"/></a:solidFill><a:latin typeface="Arial"/></a:defRPr></a:pPr><a:endParaRPr lang="vi-VN"/></a:p></c:txPr>';
    }
    function numCache(arr, fmt) {
      return '<c:numCache><c:formatCode>' + _xlEsc(fmt || 'General') + '</c:formatCode><c:ptCount val="' + arr.length + '"/>' +
        arr.map(function (v, i) { return '<c:pt idx="' + i + '"><c:v>' + v + '</c:v></c:pt>'; }).join('') + '</c:numCache>';
    }
    function strCache(arr) {
      return '<c:strCache><c:ptCount val="' + arr.length + '"/>' +
        arr.map(function (v, i) { return '<c:pt idx="' + i + '"><c:v>' + _xlEsc(v) + '</c:v></c:pt>'; }).join('') + '</c:strCache>';
    }
    var horizontal = spec.dir === 'bar';
    var grid = '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E5E9F0"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>';

    var sers = spec.series.map(function (s, i) {
      var dl = spec.labels
        ? '<c:dLbls><c:numFmt formatCode="' + _xlEsc(spec.labelFmt || '#,##0') + '" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' +
          txPr(800, '5F6B7A', false) + '<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/>' +
          '<c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>'
        : '';
      return '<c:ser><c:idx val="' + i + '"/><c:order val="' + i + '"/>' +
        '<c:tx><c:strRef><c:f>' + _xlEsc(s.nameRef) + '</c:f>' + strCache([s.name]) + '</c:strRef></c:tx>' +
        '<c:spPr><a:solidFill><a:srgbClr val="' + s.color + '"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>' + dl +
        '<c:cat>' + (spec.catNum
          ? '<c:numRef><c:f>' + _xlEsc(spec.catRef) + '</c:f>' + numCache(spec.cats, spec.catFmt) + '</c:numRef>'
          : '<c:strRef><c:f>' + _xlEsc(spec.catRef) + '</c:f>' + strCache(spec.cats) + '</c:strRef>') + '</c:cat>' +
        '<c:val><c:numRef><c:f>' + _xlEsc(s.valRef) + '</c:f>' + numCache(s.vals, '#,##0') + '</c:numRef></c:val></c:ser>';
    }).join('');

    var catAx = '<c:catAx><c:axId val="500001"/><c:scaling><c:orientation val="' + (horizontal ? 'maxMin' : 'minMax') + '"/></c:scaling><c:delete val="0"/>' +
      '<c:axPos val="' + (horizontal ? 'l' : 'b') + '"/>' +
      (spec.catAxFmt ? '<c:numFmt formatCode="' + _xlEsc(spec.catAxFmt) + '" sourceLinked="0"/>' : '<c:numFmt formatCode="General" sourceLinked="1"/>') +
      '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
      '<c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="C9D0DA"/></a:solidFill></a:ln></c:spPr>' + txPr(900, '5F6B7A', false) +
      '<c:crossAx val="500002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>';
    var valAx = '<c:valAx><c:axId val="500002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="' + (horizontal ? 1 : 0) + '"/>' +
      '<c:axPos val="' + (horizontal ? 'b' : 'l') + '"/>' + (horizontal ? '' : grid) +
      '<c:numFmt formatCode="' + _xlEsc(spec.valFmt || '#,##0') + '" sourceLinked="0"/>' +
      '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
      '<c:spPr><a:ln><a:noFill/></a:ln></c:spPr>' + txPr(900, '5F6B7A', false) +
      '<c:crossAx val="500001"/><c:crosses val="' + (horizontal ? 'max' : 'autoZero') + '"/><c:crossBetween val="between"/></c:valAx>';

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<c:roundedCorners val="0"/><c:chart>' +
      '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1100" b="1"/></a:pPr><a:r><a:rPr lang="vi-VN" sz="1100" b="1"><a:solidFill><a:srgbClr val="1F2A44"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>' +
      _xlEsc(spec.title) + '</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>' +
      '<c:plotArea><c:layout/><c:barChart><c:barDir val="' + (horizontal ? 'bar' : 'col') + '"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + sers +
      '<c:gapWidth val="' + (spec.gap || 60) + '"/><c:axId val="500001"/><c:axId val="500002"/></c:barChart>' + catAx + valAx + '</c:plotArea>' +
      (spec.legend ? '<c:legend><c:legendPos val="b"/><c:overlay val="0"/>' + txPr(900, '5F6B7A', false) + '</c:legend>' : '') +
      '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' +
      '<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="D9DEE5"/></a:solidFill></a:ln></c:spPr>' +
      '</c:chartSpace>';
  }

  // ── Đóng gói thành file .xlsx ──
  function _xlPackage(sheets, sb, sst, names, meta) {
    var NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    var files = [], overrides = [], tableN = 0, chartN = 0, drawN = 0;
    function relXml(list) {
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        list.map(function (r) { return '<Relationship Id="' + r.id + '" Type="' + NS_R + '/' + r.type + '" Target="' + r.target + '"/>'; }).join('') + '</Relationships>';
    }

    sheets.forEach(function (ws, i) {
      var n = i + 1, rels = [], ids = { tables: [] }, rid = 1;

      if (ws.charts.length) {
        drawN++;
        ids.drawing = 'rId' + rid;
        rels.push({ id: 'rId' + rid++, type: 'drawing', target: '../drawings/drawing' + drawN + '.xml' });
        var drels = [], dx = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">';
        ws.charts.forEach(function (ch, k) {
          chartN++;
          drels.push({ id: 'rId' + (k + 1), type: 'chart', target: '../charts/chart' + chartN + '.xml' });
          files.push({ name: 'xl/charts/chart' + chartN + '.xml', data: ch.xml });
          overrides.push(['/xl/charts/chart' + chartN + '.xml', 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml']);
          dx += '<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>' + ch.from.c + '</xdr:col><xdr:colOff>' + (ch.from.dx || 0) + '</xdr:colOff><xdr:row>' + ch.from.r +
            '</xdr:row><xdr:rowOff>' + (ch.from.dy || 0) + '</xdr:rowOff></xdr:from><xdr:to><xdr:col>' + ch.to.c + '</xdr:col><xdr:colOff>' + (ch.to.dx || 0) +
            '</xdr:colOff><xdr:row>' + ch.to.r + '</xdr:row><xdr:rowOff>' + (ch.to.dy || 0) + '</xdr:rowOff></xdr:to>' +
            '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="' + (k + 2) + '" name="Biểu đồ ' + (k + 1) + '"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>' +
            '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
            '<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="' + NS_R + '" r:id="rId' + (k + 1) + '"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>';
        });
        dx += '</xdr:wsDr>';
        files.push({ name: 'xl/drawings/drawing' + drawN + '.xml', data: dx });
        files.push({ name: 'xl/drawings/_rels/drawing' + drawN + '.xml.rels', data: relXml(drels) });
        overrides.push(['/xl/drawings/drawing' + drawN + '.xml', 'application/vnd.openxmlformats-officedocument.drawing+xml']);
      }

      ws.tables.forEach(function (t) {
        tableN++;
        ids.tables.push('rId' + rid);
        rels.push({ id: 'rId' + rid++, type: 'table', target: '../tables/table' + tableN + '.xml' });
        files.push({
          name: 'xl/tables/table' + tableN + '.xml',
          data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="' + tableN +
            '" name="' + t.name + '" displayName="' + t.name + '" ref="' + t.ref + '" totalsRowShown="0"><autoFilter ref="' + t.ref + '"/>' +
            '<tableColumns count="' + t.cols.length + '">' + t.cols.map(function (c, k) { return '<tableColumn id="' + (k + 1) + '" name="' + _xlEsc(c) + '"/>'; }).join('') +
            '</tableColumns><tableStyleInfo showFirstColumn="0" showLastColumn="0" showRowStripes="0" showColumnStripes="0"/></table>'
        });
        overrides.push(['/xl/tables/table' + tableN + '.xml', 'application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml']);
      });

      files.push({ name: 'xl/worksheets/sheet' + n + '.xml', data: _xlSheetXml(ws, sst, ids) });
      if (rels.length) files.push({ name: 'xl/worksheets/_rels/sheet' + n + '.xml.rels', data: relXml(rels) });
      overrides.push(['/xl/worksheets/sheet' + n + '.xml', 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml']);
    });

    var wbRels = sheets.map(function (ws, i) { return { id: 'rId' + (i + 1), type: 'worksheet', target: 'worksheets/sheet' + (i + 1) + '.xml' }; });
    wbRels.push({ id: 'rId' + (sheets.length + 1), type: 'styles', target: 'styles.xml' });
    wbRels.push({ id: 'rId' + (sheets.length + 2), type: 'sharedStrings', target: 'sharedStrings.xml' });

    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + NS_R + '">' +
      '<workbookPr/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="16000" activeTab="0"/></bookViews><sheets>' +
      sheets.map(function (ws, i) { return '<sheet name="' + _xlEsc(ws.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets>' +
      (names.length ? '<definedNames>' + names.map(function (nm) {
        return '<definedName name="' + nm.name + '"' + (nm.sheet !== undefined ? ' localSheetId="' + nm.sheet + '"' : '') + '>' + _xlEsc(nm.ref) + '</definedName>';
      }).join('') + '</definedNames>' : '') +
      '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';

    var iso = (meta.created || new Date()).toISOString().replace(/\.\d+Z$/, 'Z');
    var all = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
        '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
        overrides.map(function (o) { return '<Override PartName="' + o[0] + '" ContentType="' + o[1] + '"/>'; }).join('') + '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + NS_R + '/officeDocument" Target="xl/workbook.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '<Relationship Id="rId3" Type="' + NS_R + '/extended-properties" Target="docProps/app.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
        'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        '<dc:title>' + _xlEsc(meta.title || 'CashFlow') + '</dc:title><dc:creator>CashFlow</dc:creator>' +
        '<dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:modified></cp:coreProperties>' },
      { name: 'docProps/app.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>CashFlow</Application></Properties>' },
      { name: 'xl/workbook.xml', data: wb },
      { name: 'xl/_rels/workbook.xml.rels', data: relXml(wbRels) }
    ].concat(files);
    all.push({ name: 'xl/styles.xml', data: sb.toXml() });
    all.push({ name: 'xl/sharedStrings.xml', data: sst.toXml() });   // phải ghi sau cùng: các sheet đã nạp chuỗi xong
    return _xlZip(all);
  }

  // ══════════════════════════════════════════════════════════════
  //   BỘ DỰNG BÁO CÁO CASHFLOW
  //   snap = {
  //     rows:  [{y,m,d,type:'income'|'expense',cat,desc,src,amount,rep}],
  //     debts: [{name,amount,borrowed:{y,m,d}|null,due:{y,m,d}|null,paid,note}],
  //     expenseCats:[nhãn], incomeCats:[nhãn], allCats:[{type,label}],
  //     budgets:{nhãn: số tiền/tháng}, balances:{...},
  //     viewYear, viewMonth, exportedAt: Date
  //   }
  // ══════════════════════════════════════════════════════════════
  function _buildCashflowXlsx(snap) {
    var sb = _xlStyleBook(), sst = _xlSharedStrings();
    var C = { navy: '1F2A44', ink: '1F2937', muted: '6B7686', line: 'D9DEE5', bg: 'F4F6F9', green: '12805C', greenL: 'E3F4EC', red: 'C0392B', redL: 'FBE9E7',
      amber: 'B7791F', amberL: 'FFF4D6', blue: '0000FF', input: 'FFF8DC', white: 'FFFFFF', teal: '0E7C86' };
    var F_VND = '#,##0" ₫";[Red]-#,##0" ₫";"–"', F_NUM = '#,##0;[Red]-#,##0;"–"', F_PCT = '0.0%;[Red]-0.0%;"–"';
    var F_DATE = 'dd/mm/yyyy', F_MONTH = '"Tháng "0', F_INT = '#,##0;-#,##0;"–"';
    var LAST = 10000, FIRST = 5;                                   // vùng dữ liệu của sheet Giao dịch
    var SRC = ['Tiền mặt', 'Chuyển khoản', 'Tiết kiệm', 'Chưa phân loại'];

    var exp = snap.exportedAt || new Date();
    var todaySerial = _xlSerial(exp.getFullYear(), exp.getMonth() + 1, exp.getDate());
    var VY = snap.viewYear || exp.getFullYear(), VM = snap.viewMonth || (exp.getMonth() + 1);

    // ── dữ liệu đã chuẩn hóa ──
    var data = (snap.rows || []).map(function (r, i) {
      return { s: _xlSerial(r.y, r.m, r.d), type: r.type === 'income' ? 'Thu nhập' : 'Chi phí', cat: r.cat, desc: r.desc || '', src: r.src,
        amount: Math.abs(Number(r.amount) || 0), rep: !!r.rep, ord: i, id: r.id || '', goal: r.goal || '' };
    });
    data.sort(function (a, b) { return (b.s - a.s) || (a.ord - b.ord); });
    var N = data.length;

    function calc(type, rep, cat, lo, hi, src) {
      var sum = 0, n = 0;
      data.forEach(function (d) {
        if (d.type !== type) return;
        if (rep && !d.rep) return;
        if (cat !== null && cat !== undefined && d.cat !== cat) return;
        if (src !== null && src !== undefined && d.src !== src) return;
        if (d.s < lo || d.s > hi) return;
        sum += d.amount; n++;
      });
      return { sum: sum, n: n };
    }

    // ── tạo style dùng chung ──
    var thin = ['thin', C.line];
    var X = {
      title: sb.xf({ font: { b: 1, sz: 20, color: C.white }, fill: C.navy, al: { h: 'left', v: 'center', indent: 1 } }),
      sub: sb.xf({ font: { sz: 10, color: 'C8D0E0' }, fill: C.navy, al: { h: 'left', v: 'center', indent: 1 } }),
      lbl: sb.xf({ font: { b: 1, sz: 9, color: C.muted }, al: { h: 'right', v: 'center' } }),
      inp: sb.xf({ font: { b: 1, sz: 11, color: C.blue }, fill: C.input, border: { l: ['thin', 'E0B84C'], r: ['thin', 'E0B84C'], t: ['thin', 'E0B84C'], b: ['thin', 'E0B84C'] }, al: { h: 'center', v: 'center' } }),
      dateBox: sb.xf({ font: { b: 1, sz: 10 }, fill: C.bg, fmt: F_DATE, border: { b: thin }, al: { h: 'center', v: 'center' } }),
      hint: sb.xf({ font: { i: 1, sz: 9, color: C.muted }, al: { h: 'left', v: 'center', indent: 1 } }),
      sec: sb.xf({ font: { b: 1, sz: 11, color: C.navy }, border: { b: ['medium', C.teal] }, al: { h: 'left', v: 'center' } }),
      th: sb.xf({ font: { b: 1, sz: 9, color: C.white }, fill: C.navy, al: { h: 'center', v: 'center', wrap: 1 } }),
      thL: sb.xf({ font: { b: 1, sz: 9, color: C.white }, fill: C.navy, al: { h: 'left', v: 'center', indent: 1 } }),
      tdL: sb.xf({ font: { sz: 10 }, border: { b: thin }, al: { h: 'left', v: 'center', indent: 1 } }),
      tdMonth: sb.xf({ font: { sz: 10 }, border: { b: thin }, fmt: F_MONTH, al: { h: 'left', v: 'center', indent: 1 } }),
      tdN: sb.xf({ font: { sz: 10 }, border: { b: thin }, fmt: F_NUM, al: { h: 'right', v: 'center' } }),
      tdI: sb.xf({ font: { sz: 10 }, border: { b: thin }, fmt: F_INT, al: { h: 'right', v: 'center' } }),
      tdP: sb.xf({ font: { sz: 10 }, border: { b: thin }, fmt: F_PCT, al: { h: 'right', v: 'center' } }),
      tdIn: sb.xf({ font: { sz: 10, color: C.blue }, fill: C.input, border: { b: thin }, fmt: F_NUM, al: { h: 'right', v: 'center' } }),
      totL: sb.xf({ font: { b: 1, sz: 10, color: C.navy }, fill: C.bg, border: { t: ['thin', C.navy], b: ['thin', C.navy] }, al: { h: 'left', v: 'center', indent: 1 } }),
      totN: sb.xf({ font: { b: 1, sz: 10, color: C.navy }, fill: C.bg, border: { t: ['thin', C.navy], b: ['thin', C.navy] }, fmt: F_NUM, al: { h: 'right', v: 'center' } }),
      totI: sb.xf({ font: { b: 1, sz: 10, color: C.navy }, fill: C.bg, border: { t: ['thin', C.navy], b: ['thin', C.navy] }, fmt: F_INT, al: { h: 'right', v: 'center' } }),
      totP: sb.xf({ font: { b: 1, sz: 10, color: C.navy }, fill: C.bg, border: { t: ['thin', C.navy], b: ['thin', C.navy] }, fmt: F_PCT, al: { h: 'right', v: 'center' } }),
      note: sb.xf({ font: { sz: 9, color: C.muted }, al: { h: 'left', v: 'top', wrap: 1, indent: 1 } })
    };
    function cardStyles(accent) {
      return {
        lab: sb.xf({ font: { b: 1, sz: 9, color: C.muted }, fill: C.bg, border: { t: ['medium', accent] }, al: { h: 'left', v: 'center', indent: 1 } }),
        val: function (fmt) { return sb.xf({ font: { b: 1, sz: 20, color: accent }, fill: C.bg, fmt: fmt, al: { h: 'left', v: 'center', indent: 1 } }); },
        sub: sb.xf({ font: { i: 1, sz: 9, color: C.muted }, fill: C.bg, al: { h: 'left', v: 'center', indent: 1 } })
      };
    }

    // ══════════════ SHEET 1: TỔNG QUAN ══════════════
    var ws1 = _xlSheet('Tổng quan');
    ws1.breaks = [30]; ws1.grid = false; ws1.tab = C.navy; ws1.landscape = true; ws1.fit = true; ws1.selected = true;
    ws1.width(1, 2); for (var ci = 2; ci <= 13; ci++) ws1.width(ci, 15); ws1.width(14, 2);

    var minS = N ? data[data.length - 1].s : todaySerial, maxS = N ? data[0].s : todaySerial;
    function ddmmyyyy(sn) { var q = _xlFromSerial(sn); return ('0' + q.d).slice(-2) + '/' + ('0' + q.m).slice(-2) + '/' + q.y; }

    ws1.put(1, 2, 'CASHFLOW · BÁO CÁO TÀI CHÍNH CÁ NHÂN', X.title); ws1.fillRange(1, 2, 1, 13, X.title); ws1.merge(1, 2, 1, 13); ws1.height(1, 42);
    ws1.put(2, 2, 'Xuất ngày ' + ddmmyyyy(todaySerial) + '  ·  ' + N + ' giao dịch  ·  ' + (snap.debts || []).length + ' khoản nợ  ·  ' + (snap.goals || []).length + ' mục tiêu  ·  dữ liệu từ ' + ddmmyyyy(minS) + ' đến ' + ddmmyyyy(maxS), X.sub);
    ws1.fillRange(2, 2, 2, 13, X.sub); ws1.merge(2, 2, 2, 13); ws1.height(2, 22);
    ws1.height(3, 8);

    // Bộ chọn kỳ (ô vàng)
    ws1.put(4, 2, 'NĂM', X.lbl); ws1.put(4, 3, VY, X.inp);
    ws1.put(4, 4, 'THÁNG', X.lbl); ws1.put(4, 5, VM, X.inp);
    var fromS = _xlSerial(VY, VM, 1), toS = _xlSerial(VY, VM + 1, 1) - 1;
    ws1.put(4, 6, 'TỪ NGÀY', X.lbl);
    ws1.put(4, 7, { f: 'DATE($C$4,IF($E$4="Cả năm",1,$E$4),1)', v: fromS }, X.dateBox);
    ws1.put(4, 8, 'ĐẾN NGÀY', X.lbl);
    ws1.put(4, 9, { f: 'EDATE($G$4,IF($E$4="Cả năm",12,1))-1', v: toS }, X.dateBox);
    ws1.put(4, 10, '◂ Đổi ô vàng (Năm / Tháng) để xem kỳ khác — mọi số liệu bên dưới tự cập nhật', X.hint); ws1.fillRange(4, 10, 4, 13, X.hint); ws1.merge(4, 10, 4, 13);
    ws1.height(4, 26); ws1.height(5, 8);
    var years = {}; years[VY] = 1; data.forEach(function (d) { years[_xlFromSerial(d.s).y] = 1; });
    var yearList = Object.keys(years).map(Number).sort().join(',');
    ws1.dv.push({ ref: 'C4', list: '"' + yearList + '"', title: 'Năm không hợp lệ', error: 'Chọn một năm trong danh sách.', promptTitle: 'Năm', prompt: 'Chọn năm cần xem.' });
    ws1.dv.push({ ref: 'E4', list: '"Cả năm,1,2,3,4,5,6,7,8,9,10,11,12"', title: 'Tháng không hợp lệ', error: 'Chọn "Cả năm" hoặc một tháng từ 1 đến 12.', promptTitle: 'Tháng', prompt: 'Chọn "Cả năm" hoặc tháng 1–12.' });

    var PERIOD = 'GD_Ngay,">="&$G$4,GD_Ngay,"<="&$I$4';
    function sumF(type, rep, catRef) {
      return 'SUMIFS(GD_SoTien,GD_Loai,"' + type + '"' + (rep ? ',GD_TinhBC,"<>Không"' : '') + (catRef ? ',GD_HangMuc,' + catRef : '') + ',' + PERIOD + ')';
    }
    function cntF(type, rep, catRef) {
      return 'COUNTIFS(GD_Loai,"' + type + '"' + (rep ? ',GD_TinhBC,"<>Không"' : '') + (catRef ? ',GD_HangMuc,' + catRef : '') + ',' + PERIOD + ')';
    }
    var pInc = calc('Thu nhập', true, null, fromS, toS), pExp = calc('Chi phí', true, null, fromS, toS);
    var pNet = pInc.sum - pExp.sum, pRate = pInc.sum ? pNet / pInc.sum : 0;

    function card(r, c1, c2, label, valObj, fmt, accent, subObj) {
      var cs = cardStyles(accent);
      ws1.put(r, c1, label, cs.lab); ws1.fillRange(r, c1, r, c2, cs.lab); ws1.merge(r, c1, r, c2);
      ws1.put(r + 1, c1, valObj, cs.val(fmt)); ws1.fillRange(r + 1, c1, r + 2, c2, cs.val(fmt)); ws1.merge(r + 1, c1, r + 2, c2);
      ws1.put(r + 3, c1, subObj, cs.sub); ws1.fillRange(r + 3, c1, r + 3, c2, cs.sub); ws1.merge(r + 3, c1, r + 3, c2);
    }
    card(6, 2, 4, 'THU NHẬP', { f: sumF('Thu nhập', true), v: pInc.sum }, F_VND, C.green,
      { f: cntF('Thu nhập', true) + '&" giao dịch"', v: pInc.n + ' giao dịch' });
    card(6, 5, 7, 'CHI PHÍ', { f: sumF('Chi phí', true), v: pExp.sum }, F_VND, C.red,
      { f: cntF('Chi phí', true) + '&" giao dịch"', v: pExp.n + ' giao dịch' });
    card(6, 8, 10, 'CHÊNH LỆCH (THU − CHI)', { f: 'B7-E7', v: pNet }, F_VND, C.teal,
      { f: 'IF(H7>=0,"Thu lớn hơn chi","Chi vượt thu")', v: pNet >= 0 ? 'Thu lớn hơn chi' : 'Chi vượt thu' });
    card(6, 11, 13, 'TỶ LỆ TIẾT KIỆM', { f: 'IF(B7=0,0,H7/B7)', v: pRate }, F_PCT, C.amber, 'Chênh lệch ÷ Thu nhập');
    ws1.height(6, 20); ws1.height(7, 22); ws1.height(8, 22); ws1.height(9, 18); ws1.height(10, 10);
    var dxGreenF = sb.dxf({ font: { b: 1, color: C.green } }), dxRedF = sb.dxf({ font: { b: 1, color: C.red } });
    ws1.cf.push({ ref: 'H7', rules: [{ type: 'expression', dxf: dxRedF, formula: '$H$7<0' }, { type: 'expression', dxf: dxGreenF, formula: '$H$7>0' }] });

    // Số dư tại thời điểm xuất (ảnh chụp)
    var bal = snap.balances || {};
    ws1.put(11, 2, 'SỐ DƯ TẠI THỜI ĐIỂM XUẤT   ·   ảnh chụp từ ứng dụng, không tự cập nhật   ·   Tài sản ròng = Ngân hàng + Tiền mặt + Chưa phân loại', X.sec);
    ws1.fillRange(11, 2, 11, 13, X.sec); ws1.merge(11, 2, 11, 13); ws1.height(11, 24);
    var balItems = [['TÀI SẢN RÒNG', bal.netWorth, C.navy], ['TIẾT KIỆM / ĐẦU TƯ', bal.savings, C.amber], ['NGÂN HÀNG', bal.bank, C.teal],
      ['TIỀN MẶT', bal.cash, C.green], ['CHƯA PHÂN LOẠI', bal.uncategorized, C.muted], ['NỢ CHO VAY (CHỜ THU)', bal.pendingDebt, C.red]];
    var balLab = sb.xf({ font: { b: 1, sz: 8, color: C.muted }, fill: C.bg, al: { h: 'left', v: 'center', indent: 1 } });
    balItems.forEach(function (it, k) {
      var c1 = 2 + k * 2, c2 = c1 + 1;
      var vs = sb.xf({ font: { b: 1, sz: 13, color: it[2] }, fill: C.bg, fmt: F_VND, border: { b: ['medium', it[2]] }, al: { h: 'left', v: 'center', indent: 1 } });
      ws1.put(12, c1, it[0], balLab); ws1.fillRange(12, c1, 12, c2, balLab); ws1.merge(12, c1, 12, c2);
      ws1.put(13, c1, Number(it[1]) || 0, vs); ws1.fillRange(13, c1, 13, c2, vs); ws1.merge(13, c1, 13, c2);
    });
    ws1.height(12, 18); ws1.height(13, 28); ws1.height(14, 12);

    // Bảng theo tháng
    var R_M0 = 17;                                   // hàng tháng 1
    ws1.put(15, 2, { f: '"DÒNG TIỀN THEO THÁNG  ·  "&$C$4', v: 'DÒNG TIỀN THEO THÁNG  ·  ' + VY }, X.sec);
    ws1.fillRange(15, 2, 15, 7, X.sec); ws1.merge(15, 2, 15, 7); ws1.height(15, 24);
    ['Tháng', 'Thu nhập', 'Chi phí', 'Chênh lệch', 'Tiết kiệm %', 'Lũy kế'].forEach(function (h, k) { ws1.put(16, 2 + k, h, k === 0 ? X.thL : X.th); });
    ws1.height(16, 22);
    var mInc = [], mExp = [], cum = 0, tInc = 0, tExp = 0;
    for (var m = 1; m <= 12; m++) {
      var r = R_M0 + m - 1, lo = _xlSerial(VY, m, 1), hi = _xlSerial(VY, m + 1, 1) - 1;
      var mi = calc('Thu nhập', true, null, lo, hi).sum, me = calc('Chi phí', true, null, lo, hi).sum, mn = mi - me;
      cum += mn; tInc += mi; tExp += me; mInc.push(mi); mExp.push(me);
      var dr = 'GD_Ngay,">="&DATE($C$4,$B' + r + ',1),GD_Ngay,"<"&DATE($C$4,$B' + r + '+1,1)';
      ws1.put(r, 2, m, X.tdMonth);
      ws1.put(r, 3, { f: 'SUMIFS(GD_SoTien,GD_Loai,"Thu nhập",GD_TinhBC,"<>Không",' + dr + ')', v: mi }, X.tdN);
      ws1.put(r, 4, { f: 'SUMIFS(GD_SoTien,GD_Loai,"Chi phí",GD_TinhBC,"<>Không",' + dr + ')', v: me }, X.tdN);
      ws1.put(r, 5, { f: 'C' + r + '-D' + r, v: mn }, X.tdN);
      ws1.put(r, 6, { f: 'IF(C' + r + '=0,0,E' + r + '/C' + r + ')', v: mi ? mn / mi : 0 }, X.tdP);
      ws1.put(r, 7, { f: r === R_M0 ? 'E' + r : 'G' + (r - 1) + '+E' + r, v: cum }, X.tdN);
      ws1.height(r, 20);
    }
    var R_MT = R_M0 + 12;                            // hàng tổng = 29
    ws1.put(R_MT, 2, 'Cả năm', X.totL);
    ws1.put(R_MT, 3, { f: 'SUM(C' + R_M0 + ':C' + (R_MT - 1) + ')', v: tInc }, X.totN);
    ws1.put(R_MT, 4, { f: 'SUM(D' + R_M0 + ':D' + (R_MT - 1) + ')', v: tExp }, X.totN);
    ws1.put(R_MT, 5, { f: 'C' + R_MT + '-D' + R_MT, v: tInc - tExp }, X.totN);
    ws1.put(R_MT, 6, { f: 'IF(C' + R_MT + '=0,0,E' + R_MT + '/C' + R_MT + ')', v: tInc ? (tInc - tExp) / tInc : 0 }, X.totP);
    ws1.put(R_MT, 7, null, X.totN); ws1.height(R_MT, 22);
    var dxPos = sb.dxf({ font: { color: C.green } });
    ws1.cf.push({ ref: 'C' + R_M0 + ':C' + (R_MT - 1), rules: [{ type: 'dataBar', color: 'A8DCC5' }] });
    ws1.cf.push({ ref: 'D' + R_M0 + ':D' + (R_MT - 1), rules: [{ type: 'dataBar', color: 'F2B5AD' }] });
    ws1.cf.push({ ref: 'E' + R_M0 + ':E' + R_MT, rules: [{ type: 'expression', dxf: dxPos, formula: 'E' + R_M0 + '>0' }] });

    // Chi phí theo hạng mục
    var periodTxt = VM ? 'tháng ' + VM + '/' + VY : 'cả năm ' + VY;
    var PTXT_F = 'IF($E$4="Cả năm","cả năm "&$C$4,"tháng "&$E$4&"/"&$C$4)';
    var R_E0 = 33, expCats = snap.expenseCats || [], nE = expCats.length, R_EX = R_E0 + nE, R_ET = R_EX + 1;
    ws1.put(31, 2, { f: '"CHI PHÍ THEO HẠNG MỤC  ·  "&' + PTXT_F, v: 'CHI PHÍ THEO HẠNG MỤC  ·  ' + periodTxt }, X.sec);
    ws1.fillRange(31, 2, 31, 7, X.sec); ws1.merge(31, 2, 31, 7); ws1.height(31, 24);
    ws1.put(32, 2, 'Hạng mục', X.thL); ws1.fillRange(32, 2, 32, 3, X.thL); ws1.merge(32, 2, 32, 3);
    ['Số tiền', '% tổng chi', 'Ngân sách / tháng', '% ngân sách kỳ'].forEach(function (h, k) { ws1.put(32, 4 + k, h, X.th); });
    ws1.height(32, 28);
    var eVals = [], eSum = 0, monthsInPeriod = 12;      // mặc định mô phỏng tháng đang chọn → 1
    monthsInPeriod = VM ? 1 : 12;
    expCats.forEach(function (lab, k) {
      var r = R_E0 + k, v = calc('Chi phí', true, lab, fromS, toS).sum, bud = (snap.budgets || {})[lab];
      eVals.push(v); eSum += v;
      ws1.put(r, 2, lab, X.tdL); ws1.fillRange(r, 2, r, 3, X.tdL); ws1.merge(r, 2, r, 3);
      ws1.put(r, 4, { f: sumF('Chi phí', true, '$B' + r), v: v }, X.tdN);
      ws1.put(r, 5, { f: 'IF($D$' + R_ET + '=0,0,D' + r + '/$D$' + R_ET + ')', v: pExp.sum ? v / pExp.sum : 0 }, X.tdP);
      ws1.put(r, 6, bud ? Number(bud) : null, X.tdIn);
      ws1.put(r, 7, { f: 'IF(OR(F' + r + '="",F' + r + '=0),"",D' + r + '/(F' + r + '*IF($E$4="Cả năm",12,1)))', v: bud ? v / (Number(bud) * monthsInPeriod) : '' }, X.tdP);
      ws1.height(r, 20);
    });
    var restE = pExp.sum - eSum;
    ws1.put(R_EX, 2, 'Khác (chưa xếp hạng mục)', X.tdL); ws1.fillRange(R_EX, 2, R_EX, 3, X.tdL); ws1.merge(R_EX, 2, R_EX, 3);
    ws1.put(R_EX, 4, { f: 'E7-SUM(D' + R_E0 + ':D' + (R_EX - 1) + ')', v: restE }, X.tdN);
    ws1.put(R_EX, 5, { f: 'IF($D$' + R_ET + '=0,0,D' + R_EX + '/$D$' + R_ET + ')', v: pExp.sum ? restE / pExp.sum : 0 }, X.tdP);
    ws1.put(R_EX, 6, null, X.tdN); ws1.put(R_EX, 7, null, X.tdN); ws1.height(R_EX, 20);
    ws1.put(R_ET, 2, 'Tổng chi phí', X.totL); ws1.fillRange(R_ET, 2, R_ET, 3, X.totL); ws1.merge(R_ET, 2, R_ET, 3);
    ws1.put(R_ET, 4, { f: 'SUM(D' + R_E0 + ':D' + R_EX + ')', v: pExp.sum }, X.totN);
    ws1.put(R_ET, 5, { f: 'SUM(E' + R_E0 + ':E' + R_EX + ')', v: pExp.sum ? 1 : 0 }, X.totP);
    ws1.put(R_ET, 6, null, X.totN); ws1.put(R_ET, 7, null, X.totN); ws1.height(R_ET, 22);
    var dxOver = sb.dxf({ font: { b: 1, color: C.red }, fill: C.redL }), dxWarn = sb.dxf({ font: { b: 1, color: C.amber }, fill: C.amberL }), dxOk = sb.dxf({ font: { color: C.green } });
    var gRef = 'G' + R_E0 + ':G' + (R_EX - 1);
    ws1.cf.push({ ref: gRef, rules: [
      { type: 'expression', dxf: dxOver, formula: 'AND(ISNUMBER(G' + R_E0 + '),G' + R_E0 + '>1)' },
      { type: 'expression', dxf: dxWarn, formula: 'AND(ISNUMBER(G' + R_E0 + '),G' + R_E0 + '>0.85)' },
      { type: 'expression', dxf: dxOk, formula: 'AND(ISNUMBER(G' + R_E0 + '),G' + R_E0 + '<=0.85)' }] });
    ws1.cf.push({ ref: 'D' + R_E0 + ':D' + (R_EX - 1), rules: [{ type: 'dataBar', color: 'F2B5AD' }] });

    // Thu nhập theo hạng mục  |  Theo nguồn tiền
    var R_I_T = R_ET + 2, R_I_H = R_I_T + 1, R_I0 = R_I_H + 1, incCats = snap.incomeCats || [], nI = incCats.length, R_IX = R_I0 + nI, R_IT = R_IX + 1;
    ws1.put(R_I_T, 2, { f: '"THU NHẬP THEO HẠNG MỤC  ·  "&' + PTXT_F, v: 'THU NHẬP THEO HẠNG MỤC  ·  ' + periodTxt }, X.sec);
    ws1.fillRange(R_I_T, 2, R_I_T, 7, X.sec); ws1.merge(R_I_T, 2, R_I_T, 7); ws1.height(R_I_T, 24);
    ws1.put(R_I_H, 2, 'Hạng mục', X.thL); ws1.fillRange(R_I_H, 2, R_I_H, 3, X.thL); ws1.merge(R_I_H, 2, R_I_H, 3);
    ['Số tiền', '% tổng thu', 'Số giao dịch', 'Trung bình / GD'].forEach(function (h, k) { ws1.put(R_I_H, 4 + k, h, X.th); });
    ws1.height(R_I_H, 28);
    var iSum = 0, iCnt = 0;
    incCats.forEach(function (lab, k) {
      var r = R_I0 + k, cc = calc('Thu nhập', true, lab, fromS, toS);
      iSum += cc.sum; iCnt += cc.n;
      ws1.put(r, 2, lab, X.tdL); ws1.fillRange(r, 2, r, 3, X.tdL); ws1.merge(r, 2, r, 3);
      ws1.put(r, 4, { f: sumF('Thu nhập', true, '$B' + r), v: cc.sum }, X.tdN);
      ws1.put(r, 5, { f: 'IF($D$' + R_IT + '=0,0,D' + r + '/$D$' + R_IT + ')', v: pInc.sum ? cc.sum / pInc.sum : 0 }, X.tdP);
      ws1.put(r, 6, { f: cntF('Thu nhập', true, '$B' + r), v: cc.n }, X.tdI);
      ws1.put(r, 7, { f: 'IF(F' + r + '=0,0,D' + r + '/F' + r + ')', v: cc.n ? cc.sum / cc.n : 0 }, X.tdN);
      ws1.height(r, 20);
    });
    var restI = pInc.sum - iSum, restIn = pInc.n - iCnt;
    ws1.put(R_IX, 2, 'Khác (chưa xếp hạng mục)', X.tdL); ws1.fillRange(R_IX, 2, R_IX, 3, X.tdL); ws1.merge(R_IX, 2, R_IX, 3);
    ws1.put(R_IX, 4, { f: 'B7-SUM(D' + R_I0 + ':D' + (R_IX - 1) + ')', v: restI }, X.tdN);
    ws1.put(R_IX, 5, { f: 'IF($D$' + R_IT + '=0,0,D' + R_IX + '/$D$' + R_IT + ')', v: pInc.sum ? restI / pInc.sum : 0 }, X.tdP);
    ws1.put(R_IX, 6, { f: 'COUNTIFS(GD_Loai,"Thu nhập",GD_TinhBC,"<>Không",' + PERIOD + ')-SUM(F' + R_I0 + ':F' + (R_IX - 1) + ')', v: restIn }, X.tdI);
    ws1.put(R_IX, 7, { f: 'IF(F' + R_IX + '=0,0,D' + R_IX + '/F' + R_IX + ')', v: restIn ? restI / restIn : 0 }, X.tdN); ws1.height(R_IX, 20);
    ws1.put(R_IT, 2, 'Tổng thu nhập', X.totL); ws1.fillRange(R_IT, 2, R_IT, 3, X.totL); ws1.merge(R_IT, 2, R_IT, 3);
    ws1.put(R_IT, 4, { f: 'SUM(D' + R_I0 + ':D' + R_IX + ')', v: pInc.sum }, X.totN);
    ws1.put(R_IT, 5, { f: 'SUM(E' + R_I0 + ':E' + R_IX + ')', v: pInc.sum ? 1 : 0 }, X.totP);
    ws1.put(R_IT, 6, { f: 'SUM(F' + R_I0 + ':F' + R_IX + ')', v: pInc.n }, X.totI);
    ws1.put(R_IT, 7, { f: 'IF(F' + R_IT + '=0,0,D' + R_IT + '/F' + R_IT + ')', v: pInc.n ? pInc.sum / pInc.n : 0 }, X.totN); ws1.height(R_IT, 22);

    // Theo nguồn tiền (gồm cả chuyển nội bộ)
    ws1.put(R_I_T, 9, { f: '"BIẾN ĐỘNG THEO NGUỒN TIỀN  ·  "&' + PTXT_F, v: 'BIẾN ĐỘNG THEO NGUỒN TIỀN  ·  ' + periodTxt }, X.sec);
    ws1.fillRange(R_I_T, 9, R_I_T, 13, X.sec); ws1.merge(R_I_T, 9, R_I_T, 13);
    ws1.put(R_I_H, 9, 'Nguồn tiền', X.thL);
    ['Thu nhập', 'Chi phí', 'Chênh lệch', 'Số giao dịch'].forEach(function (h, k) { ws1.put(R_I_H, 10 + k, h, X.th); });
    var sTI = 0, sTE = 0, sTN = 0;
    SRC.forEach(function (sname, k) {
      var r = R_I0 + k, a = calc('Thu nhập', false, null, fromS, toS, sname), b = calc('Chi phí', false, null, fromS, toS, sname);
      sTI += a.sum; sTE += b.sum; sTN += a.n + b.n;
      var base = 'GD_Nguon,$I' + r + ',' + PERIOD;
      ws1.put(r, 9, sname, X.tdL);
      ws1.put(r, 10, { f: 'SUMIFS(GD_SoTien,GD_Loai,"Thu nhập",' + base + ')', v: a.sum }, X.tdN);
      ws1.put(r, 11, { f: 'SUMIFS(GD_SoTien,GD_Loai,"Chi phí",' + base + ')', v: b.sum }, X.tdN);
      ws1.put(r, 12, { f: 'J' + r + '-K' + r, v: a.sum - b.sum }, X.tdN);
      ws1.put(r, 13, { f: 'COUNTIFS(' + base + ')', v: a.n + b.n }, X.tdI);
    });
    var R_ST = R_I0 + SRC.length;
    ws1.put(R_ST, 9, 'Tổng cộng', X.totL);
    ws1.put(R_ST, 10, { f: 'SUM(J' + R_I0 + ':J' + (R_ST - 1) + ')', v: sTI }, X.totN);
    ws1.put(R_ST, 11, { f: 'SUM(K' + R_I0 + ':K' + (R_ST - 1) + ')', v: sTE }, X.totN);
    ws1.put(R_ST, 12, { f: 'J' + R_ST + '-K' + R_ST, v: sTI - sTE }, X.totN);
    ws1.put(R_ST, 13, { f: 'SUM(M' + R_I0 + ':M' + (R_ST - 1) + ')', v: sTN }, X.totI); ws1.height(R_ST, 22);
    ws1.put(R_ST + 1, 9, 'Tính mọi giao dịch, kể cả chuyển tiết kiệm nội bộ và thu hồi nợ.', X.hint);
    ws1.fillRange(R_ST + 1, 9, R_ST + 1, 13, X.hint); ws1.merge(R_ST + 1, 9, R_ST + 1, 13);
    ws1.cf.push({ ref: 'L' + R_I0 + ':L' + R_ST, rules: [{ type: 'expression', dxf: dxPos, formula: 'L' + R_I0 + '>0' }] });

    // Ghi chú
    var R_N = Math.max(R_IT, R_ST + 1) + 2;
    ws1.put(R_N, 2, 'GHI CHÚ', X.sec); ws1.fillRange(R_N, 2, R_N, 13, X.sec); ws1.merge(R_N, 2, R_N, 13); ws1.height(R_N, 22);
    [
      '•  Thu nhập / Chi phí chỉ tính các giao dịch có cột «Tính báo cáo» khác "Không" (loại trừ chuyển tiền tiết kiệm nội bộ và thu hồi nợ) — giống cách ứng dụng tính.',
      '•  Mọi số liệu là công thức: sửa, thêm, xóa dòng ở sheet «Giao dịch» (hoặc đổi Năm / Tháng ở ô vàng phía trên) là báo cáo và biểu đồ tự cập nhật.',
      '•  Ô nền vàng, chữ xanh là ô nhập liệu (Năm, Tháng, Ngân sách / tháng). Ô «% ngân sách kỳ» chuyển vàng khi dùng trên 85% và đỏ khi vượt ngân sách.',
      '•  Có thể nhập lại chính file này vào ứng dụng bằng nút Nhập Excel — ứng dụng đọc sheet «Giao dịch».'
    ].forEach(function (t, k) { var r = R_N + 1 + k; ws1.put(r, 2, t, X.note); ws1.fillRange(r, 2, r, 13, X.note); ws1.merge(r, 2, r, 13); ws1.height(r, 28); });

    // Biểu đồ
    var QT = "'Tổng quan'!";
    ws1.charts.push({
      from: { c: 7, r: 14, dx: 60000 }, to: { c: 13, r: R_MT },
      xml: _xlChartXml({ title: 'Thu – Chi theo tháng', dir: 'col', legend: true, gap: 70, catNum: true, catRef: QT + '$B$' + R_M0 + ':$B$' + (R_MT - 1),
        cats: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], catFmt: F_MONTH, catAxFmt: '"T"0', valFmt: '[>=1000000]#,##0.0,,"tr";[>=1000]#,##0,"k";0',
        series: [
          { name: 'Thu nhập', nameRef: QT + '$C$16', color: '1E9E6A', valRef: QT + '$C$' + R_M0 + ':$C$' + (R_MT - 1), vals: mInc },
          { name: 'Chi phí', nameRef: QT + '$D$16', color: 'D6564A', valRef: QT + '$D$' + R_M0 + ':$D$' + (R_MT - 1), vals: mExp }] })
    });
    ws1.charts.push({
      from: { c: 7, r: 30, dx: 60000 }, to: { c: 13, r: R_ET },
      xml: _xlChartXml({ title: 'Chi phí theo hạng mục', dir: 'bar', legend: false, gap: 45, labels: true, labelFmt: '[>=1000000]#,##0.0,,"tr";[>=1000]#,##0,"k";0',
        catNum: false, catRef: QT + '$B$' + R_E0 + ':$B$' + (R_EX - 1), cats: expCats,
        series: [{ name: 'Số tiền', nameRef: QT + '$D$32', color: 'D6564A', valRef: QT + '$D$' + R_E0 + ':$D$' + (R_EX - 1), vals: eVals }] })
    });

    // ══════════════ SHEET 2: GIAO DỊCH ══════════════
    var ws2 = _xlSheet('Giao dịch');
    ws2.tab = C.teal; ws2.landscape = true; ws2.fit = true; ws2.freeze = { row: 4 }; ws2.titles = '$4:$4';
    [13, 13, 28, 46, 17, 18, 15, 26, 22].forEach(function (w, k) { ws2.width(k + 1, w); });
    var tTitle = sb.xf({ font: { b: 1, sz: 14, color: C.white }, fill: C.navy, al: { h: 'left', v: 'center', indent: 1 } });
    ws2.put(1, 1, 'DANH SÁCH GIAO DỊCH', tTitle); ws2.fillRange(1, 1, 1, 9, tTitle); ws2.merge(1, 1, 1, 9); ws2.height(1, 32);
    var infoL = sb.xf({ font: { b: 1, sz: 9, color: C.muted }, fill: C.bg, al: { h: 'left', v: 'center', indent: 1 } });
    var infoR = sb.xf({ font: { b: 1, sz: 9, color: C.muted }, fill: C.bg, al: { h: 'right', v: 'center' } });
    var infoCnt = sb.xf({ font: { b: 1, sz: 11, color: C.navy }, fill: C.bg, fmt: '#,##0" giao dịch"', al: { h: 'left', v: 'center' } });
    var infoSum = sb.xf({ font: { b: 1, sz: 11, color: C.navy }, fill: C.bg, fmt: F_VND, al: { h: 'left', v: 'center' } });
    var totalAmt = 0; data.forEach(function (d) { totalAmt += d.amount; });
    ws2.put(2, 1, 'Đang hiển thị', infoL); ws2.put(2, 2, null, infoL); ws2.merge(2, 1, 2, 2);
    ws2.put(2, 3, { f: 'SUBTOTAL(102,F' + FIRST + ':F' + LAST + ')', v: N }, infoCnt);
    ws2.put(2, 4, 'Tổng giá trị theo bộ lọc (Thu + Chi)', infoR);
    ws2.put(2, 5, { f: 'SUBTOTAL(109,F' + FIRST + ':F' + LAST + ')', v: totalAmt }, infoSum); ws2.merge(2, 5, 2, 6);
    ws2.put(2, 6, null, infoSum); ws2.put(2, 7, null, infoL); ws2.height(2, 24);
    ws2.put(3, 1, 'Mẹo: bấm mũi tên ở tiêu đề cột để lọc / sắp xếp. Thêm giao dịch bằng cách nhập dòng mới ngay dưới bảng (để trống 2 cột Mã). Đừng xóa cột Mã — ứng dụng dùng nó để nối lại mục tiêu khi nhập file.', X.hint);
    ws2.fillRange(3, 1, 3, 9, X.hint); ws2.merge(3, 1, 3, 9); ws2.height(3, 20);

    var H2 = ['Ngày', 'Loại', 'Hạng mục', 'Mô tả', 'Nguồn', 'Số tiền', 'Tính báo cáo', 'Mã GD', 'Mã mục tiêu'];
    var th2 = sb.xf({ font: { b: 1, sz: 10, color: C.white }, fill: C.navy, al: { h: 'center', v: 'center' } });
    H2.forEach(function (h, k) { ws2.put(4, k + 1, h, th2); }); ws2.height(4, 26);
    var s2 = {
      date: sb.xf({ font: { sz: 10 }, fmt: F_DATE, al: { h: 'center', v: 'center' } }),
      type: sb.xf({ font: { sz: 10 }, al: { h: 'center', v: 'center' } }),
      txt: sb.xf({ font: { sz: 10 }, al: { h: 'left', v: 'center', indent: 1 } }),
      amt: sb.xf({ font: { sz: 10, b: 1 }, fmt: F_VND, al: { h: 'right', v: 'center' } }),
      rep: sb.xf({ font: { sz: 10 }, al: { h: 'center', v: 'center' } }),
      id: sb.xf({ font: { sz: 8, color: '9AA4B2' }, al: { h: 'left', v: 'center', indent: 1 } })
    };
    data.forEach(function (d, i) {
      var r = FIRST + i;
      ws2.put(r, 1, d.s, s2.date); ws2.put(r, 2, d.type, s2.type); ws2.put(r, 3, d.cat, s2.txt); ws2.put(r, 4, d.desc, s2.txt);
      ws2.put(r, 5, d.src, s2.txt); ws2.put(r, 6, d.amount, s2.amt); ws2.put(r, 7, d.rep ? 'Có' : 'Không', s2.rep);
      ws2.put(r, 8, d.id, s2.id); ws2.put(r, 9, d.goal, s2.id);
    });
    ws2.tables.push({ name: 'tblGiaoDich', ref: _xlRange(4, 1, 3 + Math.max(N, 1) + 1, 9), cols: H2 });
    var catRows = (snap.allCats || []).length;
    ws2.dv.push({ ref: 'B' + FIRST + ':B' + LAST, list: '"Thu nhập,Chi phí"', title: 'Loại không hợp lệ', error: 'Chọn Thu nhập hoặc Chi phí.' });
    ws2.dv.push({ ref: 'C' + FIRST + ':C' + LAST, list: "'Danh mục'!$B$4:$B$" + (3 + Math.max(catRows, 1)), title: 'Hạng mục', error: 'Chọn hạng mục trong danh sách (xem sheet Danh mục).' });
    ws2.dv.push({ ref: 'E' + FIRST + ':E' + LAST, list: '"' + SRC.join(',') + '"', title: 'Nguồn tiền', error: 'Chọn nguồn tiền trong danh sách.' });
    ws2.dv.push({ ref: 'G' + FIRST + ':G' + LAST, list: '"Có,Không"', title: 'Tính báo cáo', error: 'Chọn Có hoặc Không.' });
    ws2.cf.push({ ref: 'F' + FIRST + ':F' + LAST, rules: [
      { type: 'expression', dxf: sb.dxf({ font: { b: 1, color: C.green } }), formula: '$B' + FIRST + '="Thu nhập"' },
      { type: 'expression', dxf: sb.dxf({ font: { b: 1, color: C.red } }), formula: '$B' + FIRST + '="Chi phí"' }] });
    ws2.cf.push({ ref: 'B' + FIRST + ':B' + LAST, rules: [
      { type: 'expression', dxf: sb.dxf({ font: { b: 1, color: C.green }, fill: C.greenL }), formula: '$B' + FIRST + '="Thu nhập"' },
      { type: 'expression', dxf: sb.dxf({ font: { b: 1, color: C.red }, fill: C.redL }), formula: '$B' + FIRST + '="Chi phí"' }] });
    ws2.cf.push({ ref: 'G' + FIRST + ':G' + LAST, rules: [{ type: 'expression', dxf: sb.dxf({ font: { i: 1, color: '9AA4B2' } }), formula: '$G' + FIRST + '="Không"' }] });
    ws2.cf.push({ ref: 'A' + FIRST + ':G' + LAST, rules: [{ type: 'expression', dxf: sb.dxf({ fill: 'F6F8FB' }), formula: 'AND($A' + FIRST + '<>"",MOD(ROW(),2)=0)' }] });


    // ══════════════ Bộ dựng sheet dạng bảng (dùng cho Công nợ, Mục tiêu, Đóng góp, Ngân sách, Thiết lập…) ══════════════
    // cols: [{ h: tiêu đề, w: độ rộng, k: 'txt'|'amt'|'date'|'int'|'pct'|'id'|'ctr'|'num' }]; rows: mảng các mảng giá trị (hoặc {f, v})
    var KSTYLE = {
      txt: s2.txt, amt: s2.amt, date: s2.date, ctr: s2.rep, id: s2.id,
      int: sb.xf({ font: { sz: 10 }, fmt: '0;[Red]-0', al: { h: 'center', v: 'center' } }),
      num: sb.xf({ font: { sz: 10 }, fmt: F_NUM, al: { h: 'right', v: 'center' } }),
      pct: sb.xf({ font: { sz: 10, b: 1 }, fmt: '0%', al: { h: 'center', v: 'center' } })
    };
    var infoInt = sb.xf({ font: { b: 1, sz: 11, color: C.navy }, fill: C.bg, fmt: '#,##0', al: { h: 'left', v: 'center' } });
    function tableSheet(o) {
      var ws = _xlSheet(o.name), n = o.cols.length, rows = o.rows || [];
      ws.tab = o.tab; ws.landscape = true; ws.fit = true; ws.freeze = { row: 4 }; ws.titles = '$4:$4';
      o.cols.forEach(function (c, k) { ws.width(k + 1, c.w || 16); });
      ws.put(1, 1, o.title, tTitle); ws.fillRange(1, 1, 1, n, tTitle); ws.merge(1, 1, 1, n); ws.height(1, 32);
      if (o.summary) {
        ws.put(2, 1, o.summary.label, infoL); ws.put(2, 2, o.summary.cell, o.summary.fmt === 'int' ? infoInt : infoSum);
        ws.fillRange(2, 3, 2, n, infoL);
      } else ws.fillRange(2, 1, 2, n, infoL);
      ws.height(2, 24);
      ws.put(3, 1, o.hint, X.hint); ws.fillRange(3, 1, 3, n, X.hint); ws.merge(3, 1, 3, n); ws.height(3, 20);
      o.cols.forEach(function (c, k) { ws.put(4, k + 1, c.h, th2); }); ws.height(4, 26);
      rows.forEach(function (row, i) {
        row.forEach(function (v, k) { ws.put(FIRST + i, k + 1, v, KSTYLE[o.cols[k].k || 'txt']); });
      });
      ws.tables.push({ name: o.table, ref: _xlRange(4, 1, 4 + Math.max(rows.length, 1), n), cols: o.cols.map(function (c) { return c.h; }) });
      ws.cf.push({ ref: 'A' + FIRST + ':' + _xlColName(n) + '1000', rules: [{ type: 'expression', dxf: sb.dxf({ fill: 'F6F8FB' }), formula: 'AND($A' + FIRST + '<>"",MOD(ROW(),2)=0)' }] });
      return ws;
    }
    function isoSerial(iso) {
      if (iso && typeof iso === 'object' && iso.y && iso.m && iso.d) return _xlSerial(+iso.y, +iso.m, +iso.d);
      var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(iso || '');
      return m ? _xlSerial(+m[1], +m[2], +m[3]) : null;
    }
    function dateSerial(dt) { return dt instanceof Date && !isNaN(dt.getTime()) ? _xlSerial(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()) : null; }
    var WALLET_VI = { bank: 'Chuyển khoản', cash: 'Tiền mặt', none: 'Không liên kết ví', savings: 'Tiết kiệm' };
    var dxRed = sb.dxf({ font: { b: 1, color: C.red }, fill: C.redL }), dxAmb = sb.dxf({ font: { b: 1, color: C.amber }, fill: C.amberL }),
      dxGrn = sb.dxf({ font: { b: 1, color: C.green }, fill: C.greenL });

    var sheets = [ws1, ws2];

    // ══════════════ SHEET 3: CÔNG NỢ ══════════════
    var debts = snap.debts || [];
    var H3 = ['Người mượn', 'Số tiền', 'Ngày mượn', 'Hẹn trả', 'Đã trả', 'Trạng thái', 'Còn lại (ngày)', 'Ghi chú',
      'Loại lãi', 'Lãi (giá trị)', 'Tiền lãi', 'Tổng phải thu', 'Nguồn cho vay', 'Ngày trả', 'Lãi đã thu', 'Ví nhận', 'Mã khoản nợ', 'Mã GD cho vay'];
    var ws3 = tableSheet({
      name: 'Công nợ', tab: C.amber, title: 'CÔNG NỢ — TIỀN CHO MƯỢN', table: 'tblCongNo',
      hint: 'Trạng thái và «Còn lại (ngày)» tự tính theo hôm nay. Đổi «Đã trả» thành Có khi đã thu hồi. Loại lãi: % (theo gốc) hoặc VND (cố định). Giữ nguyên cột Mã để nhập lại đúng liên kết.',
      summary: { label: 'Tổng nợ đang chờ thu', cell: { f: 'SUMIFS(B5:B1000,E5:E1000,"<>Có")', v: debts.reduce(function (t, d) { return t + (d.paid ? 0 : Number(d.amount) || 0); }, 0) } },
      cols: [{ h: H3[0], w: 24 }, { h: H3[1], w: 17, k: 'amt' }, { h: H3[2], w: 14, k: 'date' }, { h: H3[3], w: 14, k: 'date' }, { h: H3[4], w: 10, k: 'ctr' },
        { h: H3[5], w: 14, k: 'ctr' }, { h: H3[6], w: 14, k: 'int' }, { h: H3[7], w: 40 }, { h: H3[8], w: 10, k: 'ctr' }, { h: H3[9], w: 13, k: 'num' },
        { h: H3[10], w: 15, k: 'amt' }, { h: H3[11], w: 17, k: 'amt' }, { h: H3[12], w: 16, k: 'ctr' }, { h: H3[13], w: 14, k: 'date' }, { h: H3[14], w: 14, k: 'amt' },
        { h: H3[15], w: 15, k: 'ctr' }, { h: H3[16], w: 24, k: 'id' }, { h: H3[17], w: 24, k: 'id' }],
      rows: debts.map(function (d, i) {
        var r = FIRST + i, due = isoSerial(d.due ? d.due.y + '-' + d.due.m + '-' + d.due.d : ''), bor = isoSerial(d.borrowed ? d.borrowed.y + '-' + d.borrowed.m + '-' + d.borrowed.d : '');
        var st = d.paid ? 'Đã trả' : (due !== null && due < todaySerial ? 'Quá hạn' : 'Đang chờ');
        var lend = d.lendSource === 'cash' ? 'Tiền mặt' : d.lendSource === 'bank' ? 'Chuyển khoản' : 'Không trừ ví';
        return [d.name || '', Number(d.amount) || 0, bor, due, d.paid ? 'Có' : 'Không',
          { f: 'IF(E' + r + '="Có","Đã trả",IF(D' + r + '="","Đang chờ",IF(D' + r + '<TODAY(),"Quá hạn","Đang chờ")))', v: st },
          { f: 'IF(OR(E' + r + '="Có",D' + r + '=""),"",D' + r + '-TODAY())', v: (d.paid || due === null) ? '' : due - todaySerial },
          d.note || '', d.interestType === 'fixed' ? 'VND' : '%', Number(d.interestValue) || 0, Number(d.interestAmount) || 0,
          { f: 'B' + r + '+K' + r, v: (Number(d.amount) || 0) + (Number(d.interestAmount) || 0) },
          lend, dateSerial(d.paidAt), Number(d.interestPaid) || 0, d.paidSource ? (WALLET_VI[d.paidSource] || '') : '', d.id || '', d.lendTxId || ''];
      })
    });
    ws3.dv.push({ ref: 'E' + FIRST + ':E1000', list: '"Có,Không"', title: 'Đã trả', error: 'Chọn Có hoặc Không.' });
    ws3.dv.push({ ref: 'I' + FIRST + ':I1000', list: '"%,VND"', title: 'Loại lãi', error: 'Chọn % hoặc VND.' });
    ws3.dv.push({ ref: 'M' + FIRST + ':M1000', list: '"Tiền mặt,Chuyển khoản,Không trừ ví"', title: 'Nguồn cho vay', error: 'Chọn nguồn tiền trong danh sách.' });
    ws3.cf.push({ ref: 'F' + FIRST + ':F1000', rules: [
      { type: 'expression', dxf: dxRed, formula: '$F' + FIRST + '="Quá hạn"' }, { type: 'expression', dxf: dxAmb, formula: '$F' + FIRST + '="Đang chờ"' },
      { type: 'expression', dxf: dxGrn, formula: '$F' + FIRST + '="Đã trả"' }] });
    sheets.push(ws3);

    // ══════════════ SHEET 4–5: MỤC TIÊU TIẾT KIỆM + ĐÓNG GÓP ══════════════
    var goals = snap.goals || [], GSTAT = { active: 'Đang thực hiện', achieved: 'Đã đạt', archived: 'Đã lưu trữ' };
    var CS = 'Đóng góp mục tiêu', CSQ = "'" + CS + "'";
    var contribRows = [], goalRows = [], gTotT = 0, gTotS = 0;
    goals.forEach(function (g, gi) {
      var saved = 0;
      g.contribs.slice().sort(function (a, b) { return (isoSerial(a.date) || 0) - (isoSerial(b.date) || 0); }).forEach(function (c) {
        saved += c.amount;
        contribRows.push([g.name, isoSerial(c.date), c.initial ? 'Số dư ban đầu' : (c.amount < 0 ? 'Rút' : 'Nạp'), c.amount, WALLET_VI[c.wallet] || 'Không liên kết ví', c.note || '', g.id, c.id, (c.txIds || []).join(';')]);
      });
      var r = FIRST + gi; gTotT += g.target; gTotS += Math.max(0, saved);
      goalRows.push([g.name, g.icon || '', g.target,
        { f: 'SUMIFS(' + CSQ + '!$D$5:$D$5000,' + CSQ + '!$G$5:$G$5000,J' + r + ')', v: saved },
        { f: 'MAX(0,C' + r + '-D' + r + ')', v: Math.max(0, g.target - saved) },
        { f: 'IF(C' + r + '=0,0,MAX(0,MIN(1,D' + r + '/C' + r + ')))', v: g.target ? Math.max(0, Math.min(1, saved / g.target)) : 0 },
        isoSerial(g.deadline), GSTAT[g.status] || GSTAT.active, dateSerial(g.createdAt), g.id]);
    });
    var ws5 = tableSheet({
      name: 'Mục tiêu', tab: C.green, title: 'MỤC TIÊU TIẾT KIỆM', table: 'tblMucTieu',
      hint: '«Đã tích lũy» cộng tự động từ sheet «' + CS + '». Sửa Số tiền mục tiêu / Hạn chót / Trạng thái trực tiếp ở đây; thêm lần nạp ở sheet đóng góp.',
      summary: { label: 'Tổng đã tích lũy', cell: { f: 'SUM(D5:D1000)', v: gTotS } },
      cols: [{ h: 'Tên mục tiêu', w: 28 }, { h: 'Biểu tượng', w: 11, k: 'ctr' }, { h: 'Số tiền mục tiêu', w: 18, k: 'amt' }, { h: 'Đã tích lũy', w: 18, k: 'amt' },
        { h: 'Còn thiếu', w: 18, k: 'amt' }, { h: '% hoàn thành', w: 14, k: 'pct' }, { h: 'Hạn chót', w: 14, k: 'date' }, { h: 'Trạng thái', w: 17, k: 'ctr' },
        { h: 'Ngày tạo', w: 14, k: 'date' }, { h: 'Mã mục tiêu', w: 26, k: 'id' }],
      rows: goalRows
    });
    ws5.dv.push({ ref: 'H' + FIRST + ':H1000', list: '"' + [GSTAT.active, GSTAT.achieved, GSTAT.archived].join(',') + '"', title: 'Trạng thái', error: 'Chọn trạng thái trong danh sách.' });
    ws5.cf.push({ ref: 'F' + FIRST + ':F1000', rules: [{ type: 'dataBar', color: '5FBF8F' }] });
    ws5.cf.push({ ref: 'H' + FIRST + ':H1000', rules: [{ type: 'expression', dxf: dxGrn, formula: '$H' + FIRST + '="' + GSTAT.achieved + '"' },
      { type: 'expression', dxf: sb.dxf({ font: { i: 1, color: '9AA4B2' } }), formula: '$H' + FIRST + '="' + GSTAT.archived + '"' }] });
    sheets.push(ws5);

    var ws6 = tableSheet({
      name: CS, tab: C.green, title: 'LỊCH SỬ NẠP / RÚT CỦA MỤC TIÊU', table: 'tblDongGop',
      hint: 'Số tiền âm = rút. «Mã GD liên kết» nối với lệnh chuyển ví ở sheet Giao dịch (nhiều mã cách nhau dấu ;). Giữ nguyên các cột Mã.',
      summary: { label: 'Số lần', cell: { f: 'COUNTA(A5:A5000)', v: contribRows.length }, fmt: 'int' },
      cols: [{ h: 'Tên mục tiêu', w: 28 }, { h: 'Ngày', w: 14, k: 'date' }, { h: 'Loại', w: 16, k: 'ctr' }, { h: 'Số tiền', w: 18, k: 'amt' }, { h: 'Ví', w: 20, k: 'ctr' },
        { h: 'Ghi chú', w: 40 }, { h: 'Mã mục tiêu', w: 26, k: 'id' }, { h: 'Mã đóng góp', w: 26, k: 'id' }, { h: 'Mã GD liên kết', w: 30, k: 'id' }],
      rows: contribRows
    });
    ws6.dv.push({ ref: 'E' + FIRST + ':E5000', list: '"Chuyển khoản,Tiền mặt,Không liên kết ví"', title: 'Ví', error: 'Chọn ví trong danh sách.' });
    ws6.cf.push({ ref: 'D' + FIRST + ':D5000', rules: [{ type: 'expression', dxf: sb.dxf({ font: { b: 1, color: C.red } }), formula: '$D' + FIRST + '<0' }] });
    sheets.push(ws6);

    // ══════════════ SHEET 6: NGÂN SÁCH ══════════════
    var KIND_VI = { fixed: 'Cố định', flex: 'Linh hoạt', goal: 'Mục tiêu' };
    var bRows = [], br0 = FIRST;
    function monthRange(mk) {
      var m = /^(\d{4})-(\d{1,2})$/.exec(mk); if (!m) return [0, 0];
      return [_xlSerial(+m[1], +m[2], 1), _xlSerial(+m[1], +m[2] + 1, 1) - 1];
    }
    (snap.budgetRows || []).forEach(function (b) {
      var r = br0 + bRows.length, rg = monthRange(b.month), spent = calc('Chi phí', true, b.label, rg[0], rg[1]).sum;
      var first = 'DATE(VALUE(LEFT($A' + r + ',4)),VALUE(MID($A' + r + ',6,2)),1)';
      bRows.push([b.month, b.label, b.limit, KIND_VI[b.kind] || KIND_VI.flex,
        { f: 'SUMIFS(GD_SoTien,GD_Loai,"Chi phí",GD_TinhBC,"<>Không",GD_HangMuc,$B' + r + ',GD_Ngay,">="&' + first + ',GD_Ngay,"<"&EDATE(' + first + ',1))', v: spent },
        { f: 'C' + r + '-E' + r, v: b.limit - spent }, { f: 'IF(C' + r + '=0,0,E' + r + '/C' + r + ')', v: b.limit ? spent / b.limit : 0 }, b.id]);
    });
    (snap.dailyRows || []).forEach(function (d) { bRows.push([d.month, '⏱ Hạn mức chi tiêu mỗi ngày', d.amount, 'Hằng ngày', null, null, null, '__daily__']); });
    var ws7 = tableSheet({
      name: 'Ngân sách', tab: '3B6FD4', title: 'NGÂN SÁCH THEO THÁNG', table: 'tblNganSach',
      hint: 'Sửa «Hạn mức» để đổi ngân sách; «Đã chi», «Còn lại», «% sử dụng» tự tính từ sheet Giao dịch. Tháng viết dạng YYYY-MM (vd 2026-11).',
      summary: { label: 'Số dòng', cell: { f: 'COUNTA(A5:A1000)', v: bRows.length }, fmt: 'int' },
      cols: [{ h: 'Tháng', w: 12, k: 'ctr' }, { h: 'Hạng mục', w: 32 }, { h: 'Hạn mức', w: 18, k: 'amt' }, { h: 'Loại', w: 14, k: 'ctr' }, { h: 'Đã chi', w: 18, k: 'amt' },
        { h: 'Còn lại', w: 18, k: 'amt' }, { h: '% sử dụng', w: 13, k: 'pct' }, { h: 'Mã hạng mục', w: 20, k: 'id' }],
      rows: bRows
    });
    ws7.dv.push({ ref: 'D' + FIRST + ':D1000', list: '"Cố định,Linh hoạt,Mục tiêu,Hằng ngày"', title: 'Loại', error: 'Chọn loại trong danh sách.' });
    ws7.cf.push({ ref: 'G' + FIRST + ':G1000', rules: [{ type: 'expression', dxf: dxRed, formula: 'AND(ISNUMBER($G' + FIRST + '),$G' + FIRST + '>1)' },
      { type: 'expression', dxf: dxAmb, formula: 'AND(ISNUMBER($G' + FIRST + '),$G' + FIRST + '>0.8)' }] });
    sheets.push(ws7);

    // ══════════════ SHEET 7: SỐ DƯ THÁNG (nếu có) ══════════════
    var snaps = snap.snapshots || [], ws8 = null;
    if (snaps.length) {
      ws8 = tableSheet({
        name: 'Số dư tháng', tab: '9AA4B2', title: 'SỐ DƯ CHỐT THEO THÁNG', table: 'tblSoDuThang',
        hint: 'Số dư các tài khoản được chốt theo tháng trong ứng dụng. Giữ nguyên để nhập lại.',
        cols: [{ h: 'Năm', w: 10, k: 'ctr' }, { h: 'Tháng', w: 10, k: 'ctr' }, { h: 'Tài khoản', w: 24 }, { h: 'Số tiền', w: 20, k: 'amt' }],
        rows: snaps.map(function (b) { return [b.year, b.month, b.account, b.amount]; })
      });
      sheets.push(ws8);
    }

    // ══════════════ SHEET 8: THIẾT LẬP ══════════════
    var st = snap.settings || {};
    var ws9 = tableSheet({
      name: 'Thiết lập', tab: '9AA4B2', title: 'THIẾT LẬP SỐ DƯ', table: 'tblThietLap',
      hint: 'Các số dư gốc dùng để tính Tài sản ròng trong ứng dụng. Chỉ sửa cột «Giá trị»; cột «Mã» là khóa để nhập lại.',
      cols: [{ h: 'Mục', w: 36 }, { h: 'Giá trị', w: 20, k: 'amt' }, { h: 'Mã', w: 20, k: 'id' }],
      rows: [['Số dư ngân hàng ban đầu', Number(st.initBank) || 0, 'initBank'], ['Số dư tiền mặt ban đầu', Number(st.initCash) || 0, 'initCash'],
        ['Điều chỉnh tài sản ròng', Number(st.netWorthOffset) || 0, 'netWorthOffset'], ['Số dư tiết kiệm (gốc)', Number(st.savingsBalance) || 0, 'savingsBalance'],
        ['Số dư khởi điểm', Number(st.startingBalance) || 0, 'startingBalance']]
    });
    sheets.push(ws9);

    // ══════════════ SHEET: DANH MỤC ══════════════
    var ws4 = _xlSheet('Danh mục');
    ws4.tab = '9AA4B2'; ws4.fit = true;
    [12, 34, 3, 20, 3, 16].forEach(function (w, k) { ws4.width(k + 1, w); });
    ws4.put(1, 1, 'DANH MỤC & HƯỚNG DẪN', tTitle); ws4.fillRange(1, 1, 1, 6, tTitle); ws4.merge(1, 1, 1, 6); ws4.height(1, 32);
    ws4.put(3, 1, 'Loại', th2); ws4.put(3, 2, 'Hạng mục', th2); ws4.put(3, 4, 'Nguồn tiền', th2); ws4.put(3, 6, 'Tính báo cáo', th2);
    (snap.allCats || []).forEach(function (c, k) { ws4.put(4 + k, 1, c.type, s2.txt); ws4.put(4 + k, 2, c.label, s2.txt); });
    SRC.forEach(function (sname, k) { ws4.put(4 + k, 4, sname, s2.txt); });
    ws4.put(4, 6, 'Có', s2.txt); ws4.put(5, 6, 'Không', s2.txt);
    var R_G = 4 + Math.max((snap.allCats || []).length, SRC.length) + 1;
    ws4.put(R_G, 1, 'CÁCH DÙNG', X.sec); ws4.fillRange(R_G, 1, R_G, 6, X.sec); ws4.merge(R_G, 1, R_G, 6); ws4.height(R_G, 24);
    [
      '•  Các cột Loại, Hạng mục, Nguồn, Tính báo cáo ở sheet «Giao dịch» có danh sách chọn lấy từ trang này.',
      '•  Hạng mục lạ (không có trong danh sách) vẫn được giữ nguyên khi nhập lại vào ứng dụng, nhưng báo cáo Tổng quan sẽ xếp vào dòng «Khác».',
      '•  «Tính báo cáo = Không» dành cho chuyển tiền tiết kiệm nội bộ và thu hồi nợ — không phải thu nhập hay chi phí thật.',
      '•  Công thức dùng các tên vùng GD_Ngay, GD_Loai, GD_HangMuc, GD_Nguon, GD_SoTien, GD_TinhBC (xem Formulas ▸ Name Manager), phủ đến dòng ' + LAST + '.'
    ].forEach(function (t, k) { var r = R_G + 1 + k; ws4.put(r, 1, t, X.note); ws4.fillRange(r, 1, r, 6, X.note); ws4.merge(r, 1, r, 6); ws4.height(r, 30); });

    sheets.push(ws4);

    var colLetter = { Ngay: 'A', Loai: 'B', HangMuc: 'C', Nguon: 'E', SoTien: 'F', TinhBC: 'G' };
    var names = Object.keys(colLetter).map(function (k) {
      return { name: 'GD_' + k, ref: "'Giao dịch'!$" + colLetter[k] + '$' + FIRST + ':$' + colLetter[k] + '$' + LAST };
    });
    names.push({ name: '_xlnm.Print_Titles', sheet: 1, ref: "'Giao dịch'!$4:$4" });
    names.push({ name: '_xlnm.Print_Titles', sheet: 2, ref: "'Công nợ'!$4:$4" });

    return _xlPackage(sheets, sb, sst, names, { created: exp, title: 'CashFlow — Báo cáo tài chính' });
  }

  // ══════════════════════════════════════════════════════════════
  //   NHẬP FILE EXCEL — đọc theo TÊN CỘT (không theo vị trí)
  //   Hiểu: file mới (sheet «Giao dịch») và file xuất kiểu cũ
  //   (sheet Expenses / Income, không có cột Năm).
  //   sheets = [{ name, rows: [[ô, ô, ...], ...] }]  (kết quả sheet_to_json header:1)
  //   ctx    = { defaultYear, uid(), now }
  // ══════════════════════════════════════════════════════════════
  function _xlNorm(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/[đĐ]/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /** Ô ngày → {y,m,d} hoặc null. Hiểu: số seri Excel, "dd/mm/yyyy", "yyyy-mm-dd". */
  function _xlParseDate(v) {
    if (typeof v === 'number') {
      if (v > 36526 && v < 73051) return _xlFromSerial(Math.floor(v));
      return null;
    }
    if (typeof v === 'string') {
      var s = v.trim(), m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
      if (m) return { d: +m[1], m: +m[2], y: +m[3] };
      m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (m) return { y: +m[1], m: +m[2], d: +m[3] };
    }
    return null;
  }

  function _xlParseAmount(v) {
    if (typeof v === 'number') return Math.abs(v);
    if (typeof v === 'string') {
      var digits = v.replace(/[^\d]/g, '');
      return digits ? Number(digits) : NaN;
    }
    return NaN;
  }

  function _xlParseSource(v) {
    var s = _xlNorm(v);
    if (/(^| )(cash|tien mat|tien)( |$)/.test(s)) return 'cash';
    if (/bank|chuyen|ngan hang/.test(s)) return 'bank';
    if (/saving|tiet kiem/.test(s)) return 'savings';
    return 'uncategorized';
  }

  var _XL_SKIP_SHEETS = ['tong quan', 'summary', 'tom tat', 'danh muc', 'cong no', 'huong dan', 'muc tieu', 'dong gop muc tieu', 'ngan sach', 'so du thang', 'thiet lap'];

  function _parseImportSheets(sheets, ctx) {
    var out = [], skippedRows = 0, skippedSheets = [], seenIds = {};

    sheets.forEach(function (sh) {
      var nm = _xlNorm(sh.name), rows = sh.rows || [];
      if (_XL_SKIP_SHEETS.indexOf(nm) !== -1) { skippedSheets.push(sh.name); return; }

      // Tìm dòng tiêu đề: dòng đầu tiên (trong 15 dòng đầu) có cột «Số tiền» / «Amount»
      var hi = -1;
      for (var i = 0; i < Math.min(rows.length, 15); i++) {
        var cells = (rows[i] || []).map(_xlNorm);
        if (cells.indexOf('so tien') !== -1 || cells.indexOf('amount') !== -1) { hi = i; break; }
      }
      if (hi < 0) { if (rows.length > 1) skippedSheets.push(sh.name); return; }

      var head = rows[hi].map(_xlNorm);
      function find(list) { for (var k = 0; k < list.length; k++) { var ix = head.indexOf(list[k]); if (ix !== -1) return ix; } return -1; }
      var col = {
        date: find(['ngay', 'date', 'ngay giao dich']), month: find(['thang', 'month']), year: find(['nam', 'year']),
        type: find(['loai', 'type']), desc: find(['mo ta', 'description', 'noi dung']), cat: find(['hang muc', 'category']),
        src: find(['nguon', 'source', 'nguon tien']), amt: find(['so tien', 'amount']),
        id: find(['ma gd', 'id']), goal: find(['ma muc tieu'])
      };
      var sheetIsIncome = nm.indexOf('income') !== -1 || /(^| )thu( |$)/.test(nm);

      for (var r = hi + 1; r < rows.length; r++) {
        var row = rows[r];
        if (!row || !row.length) continue;
        var blank = true;
        for (var q = 0; q < row.length; q++) { if (row[q] !== null && row[q] !== undefined && String(row[q]).trim() !== '') { blank = false; break; } }
        if (blank) continue;

        // Ngày
        var dv = col.date >= 0 ? row[col.date] : undefined, day, month, year, dt = _xlParseDate(dv);
        if (dt) { day = dt.d; month = dt.m; year = dt.y; }
        else if (typeof dv === 'number' && dv >= 1 && dv <= 31) {
          day = dv; month = col.month >= 0 ? Number(row[col.month]) : NaN;
          year = col.year >= 0 ? Number(row[col.year]) : NaN;
          if (!(year >= 2000 && year <= 2100)) year = ctx.defaultYear;
        } else { skippedRows++; continue; }

        var amount = col.amt >= 0 ? _xlParseAmount(row[col.amt]) : NaN;
        if (!(day >= 1 && day <= 31) || !(month >= 1 && month <= 12) || !(year >= 2000 && year <= 2100) || !(amount > 0)) { skippedRows++; continue; }

        // Loại: ưu tiên cột «Loại», nếu không có thì theo tên sheet
        var type = sheetIsIncome ? 'income' : 'expense';
        if (col.type >= 0 && row[col.type] !== undefined && String(row[col.type]).trim() !== '') {
          var tn = _xlNorm(row[col.type]);
          type = (tn.indexOf('thu') === 0 || tn.indexOf('income') === 0) ? 'income' : 'expense';
        }

        var category = col.cat >= 0 ? String(row[col.cat] === undefined || row[col.cat] === null ? '' : row[col.cat]).trim() : '';
        // «🤝 Thu nợ» ở file Excel ↔ mã 'thu-no' trong ứng dụng (ứng dụng loại khoản này khỏi Thu nhập)
        if (type === 'income' && _xlNorm(category) === 'thu no') category = 'thu-no';
        if (type === 'expense' && _xlNorm(category).indexOf('cho vay') !== -1) category = 'cho-vay';

        // Mã giao dịch có sẵn trong file (xuất từ ứng dụng) được giữ lại nếu không trùng; ngược lại tạo mã mới
        var rid = col.id >= 0 && row[col.id] !== undefined && row[col.id] !== null ? String(row[col.id]).trim() : '';
        if (!rid || seenIds[rid]) rid = ctx.uid();
        seenIds[rid] = 1;
        var tx = {
          id: rid, type: type, amount: Math.abs(amount), year: year, month: month, day: day,
          desc: col.desc >= 0 ? String(row[col.desc] === undefined || row[col.desc] === null ? '' : row[col.desc]).trim() : '',
          category: category, source: col.src >= 0 ? _xlParseSource(row[col.src]) : 'uncategorized', createdAt: ctx.now
        };
        var rg = col.goal >= 0 && row[col.goal] !== undefined && row[col.goal] !== null ? String(row[col.goal]).trim() : '';
        if (rg) tx.goalId = rg;
        out.push(tx);
      }
    });

    return { transactions: out, skippedRows: skippedRows, skippedSheets: skippedSheets };
  }

  // ──────────────────────────────────────────────────────────────
  //   NHẬP CÁC SHEET MỚI: Công nợ · Mục tiêu · Đóng góp · Ngân sách · Số dư tháng · Thiết lập
  //   Mỗi mục chỉ được thay thế khi file CÓ sheet tương ứng (file cũ không có → giữ nguyên dữ liệu hiện tại).
  //   ctx = { genDebtId(), genGoalId(), genContribId(), catLookup(label) → mã|'', defaultKind(catId), prevGoals[] }
  // ──────────────────────────────────────────────────────────────
  function _xlSheetByName(sheets, names) {
    for (var i = 0; i < sheets.length; i++) { if (names.indexOf(_xlNorm(sheets[i].name)) !== -1) return sheets[i]; }
    return null;
  }
  /** Tìm dòng tiêu đề (trong 15 dòng đầu) chứa cột `must`; trả về { hi, head } hoặc null */
  function _xlFindHeader(rows, must) {
    for (var i = 0; i < Math.min(rows.length, 15); i++) {
      var head = (rows[i] || []).map(_xlNorm);
      if (head.indexOf(must) !== -1) return { hi: i, head: head };
    }
    return null;
  }
  function _xlCols(head, spec) {
    var out = {};
    Object.keys(spec).forEach(function (k) {
      out[k] = -1;
      for (var j = 0; j < spec[k].length; j++) { var ix = head.indexOf(spec[k][j]); if (ix !== -1) { out[k] = ix; break; } }
    });
    return out;
  }
  function _xlCell(row, ix) { return ix >= 0 && row[ix] !== undefined && row[ix] !== null ? row[ix] : ''; }
  function _xlText(row, ix) { return String(_xlCell(row, ix)).trim(); }
  function _xlNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var t = String(v === undefined || v === null ? '' : v).replace(/[^\d,.\-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    return t === '' || t === '-' ? NaN : Number(t);
  }
  function _xlIso(v) {
    var d = _xlParseDate(v);
    return d && d.y >= 1990 && d.y <= 2100 && d.m >= 1 && d.m <= 12 && d.d >= 1 && d.d <= 31 ? d.y + '-' + String(d.m).padStart(2, '0') + '-' + String(d.d).padStart(2, '0') : '';
  }
  function _xlRowBlank(row) {
    if (!row) return true;
    for (var q = 0; q < row.length; q++) { if (row[q] !== null && row[q] !== undefined && String(row[q]).trim() !== '') return false; }
    return true;
  }
  function _xlWalletKey(v) {
    var n = _xlNorm(v);
    if (/tien mat|cash/.test(n)) return 'cash';
    if (/chuyen khoan|bank|ngan hang/.test(n)) return 'bank';
    if (/tiet kiem|saving/.test(n)) return 'savings';
    return 'none';
  }
  function _xlMonthKey(v) {
    if (typeof v === 'number') { var d = _xlParseDate(v); return d ? d.y + '-' + String(d.m).padStart(2, '0') : ''; }
    var s = String(v === undefined || v === null ? '' : v).trim(), m = /^(\d{4})[-\/](\d{1,2})/.exec(s);
    if (m && +m[2] >= 1 && +m[2] <= 12) return m[1] + '-' + String(+m[2]).padStart(2, '0');
    m = /^(\d{1,2})[-\/](\d{4})$/.exec(s);
    if (m && +m[1] >= 1 && +m[1] <= 12) return m[2] + '-' + String(+m[1]).padStart(2, '0');
    return '';
  }

  function _parseImportExtras(sheets, ctx) {
    var res = { debts: null, goals: null, budgetPlans: null, dailyLimits: null, settings: null, snapshots: null, counts: {} };

    // ── Công nợ ──
    var sh = _xlSheetByName(sheets, ['cong no']), hd = sh && _xlFindHeader(sh.rows || [], 'nguoi muon');
    if (hd) {
      var c = _xlCols(hd.head, {
        name: ['nguoi muon'], amt: ['so tien'], bor: ['ngay muon'], due: ['hen tra'], paid: ['da tra'], note: ['ghi chu'],
        itype: ['loai lai'], ival: ['lai gia tri'], iamt: ['tien lai'], lsrc: ['nguon cho vay'], paidAt: ['ngay tra'],
        ipaid: ['lai da thu'], psrc: ['vi nhan'], id: ['ma khoan no'], lend: ['ma gd cho vay']
      });
      var debts = [], dSeen = {};
      for (var r = hd.hi + 1; r < sh.rows.length; r++) {
        var row = sh.rows[r];
        if (_xlRowBlank(row)) continue;
        var name = _xlText(row, c.name), amount = _xlNum(_xlCell(row, c.amt));
        if (!name || !(amount > 0)) continue;
        var paid = /^(co|yes|true|1|da tra)$/.test(_xlNorm(_xlCell(row, c.paid)));
        var it = _xlNorm(_xlCell(row, c.itype)), itype = /fixed|co dinh|vnd/.test(it) ? 'fixed' : 'pct';
        var ival = _xlNum(_xlCell(row, c.ival)); if (!(ival > 0)) ival = 0;
        var iamt = _xlNum(_xlCell(row, c.iamt)); if (!(iamt > 0)) iamt = _calcInterest(amount, itype, ival);
        var ls = _xlWalletKey(_xlCell(row, c.lsrc)); if (ls !== 'cash' && ls !== 'bank') ls = 'none';
        var did = _xlText(row, c.id); if (!did || dSeen[did]) did = ctx.genDebtId(); dSeen[did] = 1;
        var debt = {
          id: did, debtorName: name.slice(0, 120), amount: amount, dateBorrowed: _xlIso(_xlCell(row, c.bor)), expectedReturnDate: _xlIso(_xlCell(row, c.due)),
          status: paid ? 'paid' : 'pending', note: _xlText(row, c.note), createdAt: Date.now() + debts.length,
          lendSource: ls, interestType: itype, interestValue: ival, interestAmount: iamt
        };
        var lt = _xlText(row, c.lend); if (lt) debt.lendTxId = lt;
        if (paid) {
          var pd = _xlParseDate(_xlCell(row, c.paidAt));
          debt.paidAt = pd ? new Date(pd.y, pd.m - 1, pd.d, 12, 0, 0).getTime() : Date.now();
          var ip = _xlNum(_xlCell(row, c.ipaid)); if (ip > 0) debt.interestPaid = ip;
          var ps = _xlWalletKey(_xlCell(row, c.psrc)); if (ps === 'cash' || ps === 'bank') debt.paidSource = ps;
        }
        debts.push(debt);
      }
      res.debts = debts; res.counts.debts = debts.length;
    }

    // ── Mục tiêu + đóng góp ──
    sh = _xlSheetByName(sheets, ['muc tieu']); hd = sh && _xlFindHeader(sh.rows || [], 'so tien muc tieu');
    if (hd) {
      var gc = _xlCols(hd.head, { name: ['ten muc tieu'], icon: ['bieu tuong'], target: ['so tien muc tieu'], dl: ['han chot'], stt: ['trang thai'], created: ['ngay tao'], id: ['ma muc tieu'] });
      var goals = [], byId = {}, byName = {}, gSeen = {};
      for (var gr = hd.hi + 1; gr < sh.rows.length; gr++) {
        var grow = sh.rows[gr];
        if (_xlRowBlank(grow)) continue;
        var gname = _xlText(grow, gc.name); if (!gname) continue;
        var gid = _xlText(grow, gc.id); if (!gid || gSeen[gid]) gid = ctx.genGoalId(); gSeen[gid] = 1;
        var prev = null; (ctx.prevGoals || []).forEach(function (pg) { if (pg && pg.id === gid) prev = pg; });
        var sn = _xlNorm(_xlCell(grow, gc.stt)), status = /dat|achiev/.test(sn) ? 'achieved' : /luu tru|archiv/.test(sn) ? 'archived' : 'active';
        var cd = _xlParseDate(_xlCell(grow, gc.created));
        var tg = _xlNum(_xlCell(grow, gc.target));
        var g = {
          id: gid, name: gname.slice(0, 80), icon: _xlText(grow, gc.icon) || (prev && prev.icon) || '🎯', target: tg > 0 ? tg : 0,
          deadline: _xlIso(_xlCell(grow, gc.dl)), createdAt: cd ? new Date(cd.y, cd.m - 1, cd.d, 12).getTime() : Date.now(), status: status, contribs: []
        };
        goals.push(g); byId[gid] = g; if (!byName[_xlNorm(gname)]) byName[_xlNorm(gname)] = g;
      }
      var cs = _xlSheetByName(sheets, ['dong gop muc tieu']), ch = cs && _xlFindHeader(cs.rows || [], 'ma dong gop');
      var nContrib = 0;
      if (ch) {
        var cc = _xlCols(ch.head, { name: ['ten muc tieu'], date: ['ngay'], kind: ['loai'], amt: ['so tien'], wallet: ['vi'], note: ['ghi chu'], gid: ['ma muc tieu'], id: ['ma dong gop'], tx: ['ma gd lien ket'] });
        var cSeen = {};
        for (var cr = ch.hi + 1; cr < cs.rows.length; cr++) {
          var crow = cs.rows[cr];
          if (_xlRowBlank(crow)) continue;
          var tgt = byId[_xlText(crow, cc.gid)] || byName[_xlNorm(_xlText(crow, cc.name))];
          var amt = _xlNum(_xlCell(crow, cc.amt));
          if (!tgt || !isFinite(amt) || amt === 0) continue;
          var kind = _xlNorm(_xlCell(crow, cc.kind));
          if (/^rut|withdraw/.test(kind) && amt > 0) amt = -amt;
          var cdate = _xlIso(_xlCell(crow, cc.date)) || (new Date().toISOString().slice(0, 10));
          var cid = _xlText(crow, cc.id); if (!cid || cSeen[cid]) cid = ctx.genContribId(); cSeen[cid] = 1;
          var contrib = { id: cid, amount: amt, date: cdate, wallet: _xlWalletKey(_xlCell(crow, cc.wallet)), txIds: _xlText(crow, cc.tx).split(/[;,\s]+/).filter(Boolean), note: _xlText(crow, cc.note), createdAt: Date.now() + nContrib };
          if (contrib.wallet !== 'bank' && contrib.wallet !== 'cash') contrib.wallet = 'none';
          if (/ban dau|initial/.test(kind)) contrib.initial = true;
          tgt.contribs.push(contrib); nContrib++;
        }
      }
      res.goals = goals; res.counts.goals = goals.length; res.counts.contribs = nContrib;
    }

    // ── Ngân sách ──
    sh = _xlSheetByName(sheets, ['ngan sach']); hd = sh && _xlFindHeader(sh.rows || [], 'han muc');
    if (hd) {
      var bc = _xlCols(hd.head, { month: ['thang'], label: ['hang muc'], limit: ['han muc'], kind: ['loai'], id: ['ma hang muc'] });
      var plans = {}, daily = {}, nb = 0;
      for (var br = hd.hi + 1; br < sh.rows.length; br++) {
        var brow = sh.rows[br];
        if (_xlRowBlank(brow)) continue;
        var mk = _xlMonthKey(_xlCell(brow, bc.month)), lim = _xlNum(_xlCell(brow, bc.limit));
        if (!mk || !(lim > 0)) continue;
        var cid2 = _xlText(brow, bc.id), kindN = _xlNorm(_xlCell(brow, bc.kind));
        if (cid2 === '__daily__' || /hang ngay|daily/.test(kindN)) { daily[mk] = Math.round(lim); nb++; continue; }
        if (!cid2) cid2 = ctx.catLookup(_xlText(brow, bc.label));
        if (!cid2) continue;
        var kd = /co dinh|fixed/.test(kindN) ? 'fixed' : /linh hoat|flex/.test(kindN) ? 'flex' : /muc tieu|goal/.test(kindN) ? 'goal' : ctx.defaultKind(cid2);
        (plans[mk] = plans[mk] || {})[cid2] = { limit: Math.round(lim), kind: kd };
        nb++;
      }
      res.budgetPlans = plans; res.dailyLimits = daily; res.counts.budgets = nb;
    }

    // ── Số dư chốt theo tháng ──
    sh = _xlSheetByName(sheets, ['so du thang']); hd = sh && _xlFindHeader(sh.rows || [], 'tai khoan');
    if (hd) {
      var sc = _xlCols(hd.head, { y: ['nam'], m: ['thang'], acc: ['tai khoan'], amt: ['so tien'] }), snaps = [];
      for (var sr = hd.hi + 1; sr < sh.rows.length; sr++) {
        var srow = sh.rows[sr];
        if (_xlRowBlank(srow)) continue;
        var yy = _xlNum(_xlCell(srow, sc.y)), mm = _xlNum(_xlCell(srow, sc.m)), aa = _xlNum(_xlCell(srow, sc.amt));
        if (!(yy >= 2000 && yy <= 2100) || !(mm >= 1 && mm <= 12) || !isFinite(aa)) continue;
        snaps.push({ year: yy, month: mm, accountId: _xlText(srow, sc.acc), amount: aa });
      }
      res.snapshots = snaps; res.counts.snapshots = snaps.length;
    }

    // ── Thiết lập số dư ──
    sh = _xlSheetByName(sheets, ['thiet lap']); hd = sh && _xlFindHeader(sh.rows || [], 'gia tri');
    if (hd) {
      var tc = _xlCols(hd.head, { val: ['gia tri'], key: ['ma'] }), set = {}, ok = ['initBank', 'initCash', 'netWorthOffset', 'savingsBalance', 'startingBalance'], nset = 0;
      for (var tr = hd.hi + 1; tr < sh.rows.length; tr++) {
        var trow = sh.rows[tr];
        if (_xlRowBlank(trow)) continue;
        var key = _xlText(trow, tc.key), v = _xlNum(_xlCell(trow, tc.val));
        if (ok.indexOf(key) !== -1 && isFinite(v)) { set[key] = v; nset++; }
      }
      res.settings = set; res.counts.settings = nset;
    }
    return res;
  }
  // ==== XLSX-CORE-END ======================================================


  /** Gom dữ liệu ứng dụng thành "snapshot" thuần để bộ dựng báo cáo xử lý */
  function _collectExportSnapshot() {
    var SRC_VI = { cash: 'Tiền mặt', bank: 'Chuyển khoản', savings: 'Tiết kiệm' };
    function iso(s) {
      var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s || '');
      return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
    }
    function catLabel(tx) {
      var c = tx.category;
      if (tx.type === 'income' && (c === 'thu-no' || c === 'Thu nợ')) return '🤝 Thu nợ';
      if (tx.type === 'expense' && c === 'cho-vay') return '💸 Cho vay';
      return _categoryDisplayName(c, tx.type);
    }
    // Cùng quy tắc với thẻ tổng kết của ứng dụng: chuyển tiết kiệm & thu hồi nợ không phải thu/chi thật
    function reported(tx) {
      var isSavings = tx.source === 'savings' || tx.category === 'tiet-kiem' || tx.category === 'Tiết kiệm' || tx.category === '🐷 Tiết kiệm';
      var isDebtRecovery = tx.category === 'thu-no' || tx.category === 'Thu nợ';
      return !isSavings && !(tx.type === 'income' && isDebtRecovery) && !_isLoanOut(tx);
    }
    var fallbackYear = _currentMonth ? _currentMonth.year : new Date().getFullYear();
    // Excel không có loại "chuyển ví": xuất mỗi lệnh thành hai dòng (chân chi + chân thu, danh mục tiết kiệm,
    // không tính vào Thu/Chi) để nhập lại vẫn đúng số dư và được gộp lại thành một lệnh.
    var _exportTxs = [];
    _data.transactions.forEach(function (tx) {
      if (tx.type !== 'transfer') { _exportTxs.push(tx); return; }
      var tid = tx.id || _uid();
      var route = ' [' + _walletLabel(tx.from) + ' → ' + _walletLabel(tx.to) + ']';
      var cleanDesc = _stripTransferRouteSuffix(tx.desc || '');
      var base = { amount: tx.amount, year: tx.year, month: tx.month, day: tx.day, desc: cleanDesc + route, category: 'tiet-kiem', goalId: tx.goalId || '' };
      // chân chi giữ mã gốc, chân thu thêm hậu tố "~2": khi nhập lại, hai chân được gộp về một lệnh chuyển ví và liên kết mục tiêu được giữ
      _exportTxs.push(Object.assign({ type: 'expense', source: tx.from, id: tid }, base), Object.assign({ type: 'income', source: tx.to, id: tid + '~2' }, base));
    });
    var rows = _exportTxs.filter(function (tx) { return tx.type === 'income' || tx.type === 'expense'; }).map(function (tx) {
      return { y: tx.year || fallbackYear, m: tx.month || 1, d: tx.day || 1, type: tx.type, cat: catLabel(tx), desc: tx.desc || '',
        src: SRC_VI[tx.source] || 'Chưa phân loại', amount: tx.amount || 0, rep: reported(tx), id: tx.id || '', goal: tx.goalId || '' };
    });

    var expenseCats = [], incomeCats = [], budgets = {}, allCats = [], seen = {};
    var bud = _getBudgetLimits(_currentMonth ? _currentMonth.year : fallbackYear, _currentMonth ? _currentMonth.month : (new Date().getMonth() + 1));
    var legacyBud = (_cashFlowMeta && _cashFlowMeta.budgets) || {};
    EXPENSE_CATEGORIES.forEach(function (c) {
      var label = _categoryDisplayName(c.id, 'expense');
      allCats.push({ type: 'Chi phí', label: label });
      if (c.id === 'tiet-kiem') return;
      expenseCats.push(label);
      var b = bud[c.id] || legacyBud[label] || legacyBud[c.name];
      if (b > 0) budgets[label] = b;
    });
    INCOME_CATEGORIES.forEach(function (c) {
      var label = _categoryDisplayName(c.id, 'income');
      if (c.id !== 'tiet-kiem') { incomeCats.push(label); allCats.push({ type: 'Thu nhập', label: label }); }
    });
    allCats.push({ type: 'Thu nhập', label: '🤝 Thu nợ' });

    _ensureDebtData();
    var debts = _data.debts.map(function (d) {
      return { name: d.debtorName, amount: d.amount, borrowed: iso(d.dateBorrowed), due: iso(d.expectedReturnDate),
        paid: _getDebtStatus(d) === 'paid', note: d.note || '',
        id: d.id || '', interestType: d.interestType === 'fixed' ? 'fixed' : 'pct', interestValue: Number(d.interestValue) || 0,
        interestAmount: Number(d.interestAmount) || 0, lendSource: d.lendSource || 'none', lendTxId: d.lendTxId || '',
        paidAt: d.paidAt ? new Date(d.paidAt) : null, interestPaid: Number(d.interestPaid) || 0, paidSource: d.paidSource || '' };
    });

    // Mục tiêu tiết kiệm + các lần nạp/rút
    var goals = _glEnsure().map(function (g) {
      var cs = (g.contribs || []).map(function (c) {
        return { id: c.id || '', date: iso(c.date), amount: Number(c.amount) || 0, wallet: c.wallet || 'none', note: c.note || '',
          txIds: Array.isArray(c.txIds) ? c.txIds.slice() : [], initial: !!c.initial };
      });
      return { id: g.id || '', name: g.name || '', icon: _glIsImgIcon(g.icon) ? '' : (g.icon || ''), target: Number(g.target) || 0,
        deadline: iso(g.deadline), status: g.status || 'active', createdAt: g.createdAt ? new Date(g.createdAt) : null, contribs: cs };
    });

    // Ngân sách theo tháng + hạn mức chi tiêu mỗi ngày
    var plans = (_cashFlowMeta && _cashFlowMeta.budgetPlans) || {}, budgetRows = [], dailyRows = [];
    Object.keys(plans).sort().forEach(function (mk) {
      var items = plans[mk] || {};
      Object.keys(items).forEach(function (id) {
        var e = items[id] || {}, lim = Number(e.limit) || 0;
        if (lim > 0) budgetRows.push({ month: mk, id: id, label: _categoryDisplayName(id, 'expense'), limit: lim, kind: e.kind || 'flex' });
      });
    });
    var dls = (_cashFlowMeta && _cashFlowMeta.dailyLimits) || {};
    Object.keys(dls).sort().forEach(function (mk) { if (Number(dls[mk]) > 0) dailyRows.push({ month: mk, amount: Number(dls[mk]) }); });

    var settings = {
      initBank: Number(_cashFlowMeta && _cashFlowMeta.initBank) || 0, initCash: Number(_cashFlowMeta && _cashFlowMeta.initCash) || 0,
      netWorthOffset: Number(_cashFlowMeta && _cashFlowMeta.netWorthOffset) || 0, savingsBalance: Number(_cashFlowMeta && _cashFlowMeta.savingsBalance) || 0,
      startingBalance: Number(_data.startingBalance) || 0
    };
    var snapshots = (_data.balanceSnapshots || []).map(function (b) {
      return { year: Number(b.year) || 0, month: Number(b.month) || 0, account: String(b.accountId == null ? '' : b.accountId), amount: Number(b.amount) || 0 };
    });

    return {
      rows: rows, debts: debts, goals: goals, budgetRows: budgetRows, dailyRows: dailyRows, settings: settings, snapshots: snapshots, expenseCats: expenseCats, incomeCats: incomeCats, allCats: allCats, budgets: budgets,
      balances: { netWorth: _computeLiveNetWorth(), savings: _calcSavingsBalance(), bank: _calcBankBalance(),
        cash: _calcCashBalance(), uncategorized: _calcUncategorizedBalance(), pendingDebt: _getTotalPendingDebt() },
      viewYear: _currentMonth ? _currentMonth.year : fallbackYear,
      viewMonth: _currentMonth ? _currentMonth.month : (new Date().getMonth() + 1),
      exportedAt: new Date()
    };
  }

  /** Xuất báo cáo Excel đầy đủ (4 sheet, công thức, biểu đồ). Lỗi → quay về bản xuất cơ bản. */
  function _exportToXlsx() {
    if (!_data || !_data.transactions || (_data.transactions.length === 0 && !(_data.debts || []).length && !(_data.goals || []).length)) {
      var statusEl = document.getElementById('hub-cf-status-msg');
      if (!statusEl) return;
      statusEl.textContent = 'No transactions to export.';
      statusEl.style.color = 'var(--danger)';
      statusEl.style.display = 'block';
      setTimeout(function () { if (statusEl) statusEl.style.display = 'none'; }, 2500);
      return;
    }
    try {
      var bytes = _buildCashflowXlsx(_collectExportSnapshot());
      var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      var now = new Date();
      var ts = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'CashFlow_Export_' + ts + '.xlsx';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
    } catch (e) {
      console.error('[CashFlow] Rich Excel export failed, using basic export:', e);
      _exportToXlsxBasic();
      var vi = _getCFLang() !== 'en';
      _showStatusMsg(vi
        ? '⚠️ Xuất bản đầy đủ gặp lỗi — đã tải bản cơ bản (KHÔNG gồm Mục tiêu, Công nợ, Chuyển ví, Ngân sách).'
        : '⚠️ Full Excel export failed — downloaded basic export (excludes Goals, Debts, Transfers, Budgets).');
    }
  }


  /** Bản xuất cơ bản (SheetJS) — dự phòng khi bản đầy đủ gặp lỗi */
  function _exportToXlsxBasic() {
    if (!_data || !_data.transactions || _data.transactions.length === 0) {
      var statusEl = document.getElementById('hub-cf-status-msg');
      if (!statusEl) return;
      statusEl.textContent = 'No transactions to export.';
      statusEl.style.color = 'var(--danger)';
      statusEl.style.display = 'block';
      setTimeout(function () { if (statusEl) statusEl.style.display = 'none'; }, 2500);
      return;
    }

    try {
      // Build Expense array
      var expenseRows = [];
      var incomeRows = [];

      _data.transactions.forEach(function (tx) {
        // Defensive: ensure source exists and is valid
        var src = tx.source || 'uncategorized';
        var sourceLabel = '';
        if (src === 'cash') sourceLabel = _t('sourceCash');
        else if (src === 'bank') sourceLabel = _t('sourceBank');
        else if (src === 'savings') sourceLabel = _t('sourceSavings');
        else sourceLabel = _t('sourceUncategorized');
        var row = {
          'Ngày': tx.day || 0,
          'Tháng': tx.month || 0,
          'Mô tả': (tx.desc || ''),
          'Hạng mục': _categoryDisplayName(tx.category, tx.type),
          'Nguồn': sourceLabel,
          'Số tiền': (tx.amount || 0)
        };
        if (tx.type === 'expense') {
          expenseRows.push(row);
        } else if (tx.type === 'income') {
          incomeRows.push(row);
        }
      });

      // Sort expense by month then day descending
      expenseRows.sort(function (a, b) {
        if (a['Tháng'] !== b['Tháng']) return b['Tháng'] - a['Tháng'];
        return b['Ngày'] - a['Ngày'];
      });

      // Sort income by month then day descending
      incomeRows.sort(function (a, b) {
        if (a['Tháng'] !== b['Tháng']) return b['Tháng'] - a['Tháng'];
        return b['Ngày'] - a['Ngày'];
      });

      // Create workbook with XLSX global
      var wb = XLSX.utils.book_new();

      // Sheet 1: Expenses
      if (expenseRows.length > 0) {
        var wsExpense = XLSX.utils.json_to_sheet(expenseRows, {
          header: ['Ngày', 'Tháng', 'Mô tả', 'Hạng mục', 'Nguồn', 'Số tiền']
        });
        XLSX.utils.book_append_sheet(wb, wsExpense, 'Expenses');
      } else {
        // Still create empty sheet with headers
        var wsEmptyExpense = XLSX.utils.aoa_to_sheet([['Ngày', 'Tháng', 'Mô tả', 'Hạng mục', 'Nguồn', 'Số tiền']]);
        XLSX.utils.book_append_sheet(wb, wsEmptyExpense, 'Expenses');
      }

      // Sheet 2: Income
      if (incomeRows.length > 0) {
        var wsIncome = XLSX.utils.json_to_sheet(incomeRows, {
          header: ['Ngày', 'Tháng', 'Mô tả', 'Hạng mục', 'Nguồn', 'Số tiền']
        });
        XLSX.utils.book_append_sheet(wb, wsIncome, 'Income');
      } else {
        var wsEmptyIncome = XLSX.utils.aoa_to_sheet([['Ngày', 'Tháng', 'Mô tả', 'Hạng mục', 'Nguồn', 'Số tiền']]);
        XLSX.utils.book_append_sheet(wb, wsEmptyIncome, 'Income');
      }

      // Write and download
      var now = new Date();
      var ts = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0');
      XLSX.writeFile(wb, 'CashFlow_Export_' + ts + '.xlsx');
    } catch (e) {
      console.error('Excel export failed:', e);
      // Graceful fallback notification
      var statusEl = _showStatusMsg('Export failed — try again.');
      if (statusEl) {
        statusEl.style.color = 'var(--danger)';
      }
    }
  }

  function _showStatusMsg(msg) {
    // create a temporary status message element if not exists
    var el = document.getElementById('hub-cf-status-msg');
    if (!el) {
      el = document.createElement('div');
      el.id = 'hub-cf-status-msg';
      el.style.cssText = 'position:fixed;bottom:1rem;right:1rem;padding:0.6rem 1.2rem;border-radius:8px;background:var(--bg-card);color:var(--text-primary);z-index:9999;font-size:0.82rem;box-shadow:0 4px 16px rgba(0,0,0,0.3);';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    setTimeout(function () { if (el) el.style.display = 'none'; }, 2500);
    return el;
  }

  // ============================================================
  //   CHART.JS — Real-time Income vs Expense Chart
  // ============================================================

  function _initChart() {
    var canvas = _qs('#hub-cf-chart-canvas');
    if (!canvas) return;

    // Destroy previous chart instance if exists
    if (_chart) {
      _chart.destroy();
      _chart = null;
    }

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    _cfcPal = _cfcPalette();
    _cfcSk = _cfcSkin();
    var mono = _cfcMono();

    _chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [
          { // 0 — Thu nhập
            type: 'bar', label: _t('chartIncome'), data: [], order: 2,
            backgroundColor: _cfcBarFill('income'), hoverBackgroundColor: function () { return _cfcRgba(_cfcPal.income, 1); },
            borderWidth: 0, borderRadius: 6, borderSkipped: 'bottom',
            barPercentage: 0.82, categoryPercentage: 0.72, maxBarThickness: 36
          },
          { // 1 — Chi phí
            type: 'bar', label: _t('chartExpense'), data: [], order: 2,
            backgroundColor: _cfcBarFill('expense'), hoverBackgroundColor: function () { return _cfcRgba(_cfcPal.expense, 1); },
            borderWidth: 0, borderRadius: 6, borderSkipped: 'bottom',
            barPercentage: 0.82, categoryPercentage: 0.72, maxBarThickness: 36
          },
          { // 2 — Dòng tiền ròng
            type: 'line', label: _t('cfcNet'), data: [], order: 0,
            borderWidth: 2, tension: 0, cubicInterpolationMode: 'monotone', fill: false,
            pointRadius: function (c) { return _cfcPointRadius(c); }, pointHoverRadius: 6, pointBorderWidth: 2, pointHitRadius: 12
          },
          { // 3 — Chi trung bình (đường mốc)
            type: 'line', label: _t('cfcAvgExpense'), data: [], order: 1,
            borderWidth: 1.25, borderDash: [6, 5], tension: 0, fill: false,
            pointRadius: 0, pointHoverRadius: 0, pointHitRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 22, right: 6, bottom: 0, left: 0 } },
        animation: { duration: reduceMotion ? 0 : 650, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            padding: 12, cornerRadius: 12, boxPadding: 5, caretSize: 6, caretPadding: 10,
            displayColors: true, usePointStyle: true,
            titleFont: { family: mono, size: 11, weight: '700' },
            bodyFont: { family: mono, size: 11.5 },
            titleMarginBottom: 8, bodySpacing: 5, footerMarginTop: 8,
            filter: function (item) { return item.datasetIndex < 3; },
            itemSort: function (a, b) { return a.datasetIndex - b.datasetIndex; },
            callbacks: {
              title: function (items) {
                var t = items.length ? _cfcTitle(items[0].label) : '';
                return _cfcSk.caps ? String(t).toUpperCase() : t;
              },
              label: function (c) {
                var v = Number(c.raw) || 0;
                var txt = c.datasetIndex === 2 ? (v >= 0 ? '+' : '') + _formatVNFull(v) : _formatVNFull(v);
                return ' ' + c.dataset.label + ': ' + txt;
              },
              labelColor: function (c) {
                var col = c.datasetIndex === 0 ? _cfcPal.income : (c.datasetIndex === 1 ? _cfcPal.expense : _cfcPal.net);
                return { borderColor: col, backgroundColor: col, borderWidth: 0, borderRadius: 3 };
              },
              labelPointStyle: function (c) { return { pointStyle: c.datasetIndex === 2 ? 'rectRot' : 'rectRounded', rotation: 0 }; },
              afterBody: function (items) {
                if (!items.length || !_cfcCur) return [];
                var i = items[0].dataIndex, s = _cfcCur.s, out = [];
                var inc = s.income[i] || 0, exp = s.expense[i] || 0;
                if (inc > 0) out.push('');
                if (inc > 0) out.push(' ' + _t('cfcRate') + ': ' + ((inc - exp) / inc * 100).toFixed(1) + '%');
                var cin = s.cashIn[i] || 0, cout = s.cashOut[i] || 0, bin = s.bankIn[i] || 0, bout = s.bankOut[i] || 0;
                if (cin + cout + bin + bout > 0) {
                  if (inc <= 0) out.push('');
                  out.push(' ' + _t('cfcCash') + ': +' + _formatCompactVND(cin) + ' / −' + _formatCompactVND(cout));
                  out.push(' ' + _t('cfcBank') + ': +' + _formatCompactVND(bin) + ' / −' + _formatCompactVND(bout));
                }
                return out;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false, drawBorder: false },
            border: { display: false },
            ticks: { maxRotation: 0, autoSkip: true, font: { family: mono, size: 10 }, padding: 8 }
          },
          y: {
            beginAtZero: true, grace: '8%',
            grid: {
              drawBorder: false, borderDash: [3, 5],
              color: _cfcGridColor
            },
            border: { display: false, dash: [3, 5] },
            ticks: {
              maxTicksLimit: 6, padding: 10, font: { family: mono, size: 10 },
              callback: function (val) { return val === 0 ? '0' : (val < 0 ? '−' : '') + _formatCompactVND(val); }
            }
          }
        }
      },
      plugins: [_cfcCrosshairPlugin, _cfcMarkersPlugin, _cfcPlatePlugin]
    });

    _cfcWatchSkin();
    _cfcBindLegend();
    _updateChart();
  }

  // ── Chart v2: state ──────────────────────────────────────────
  var _cfcPal = null;                                   // bảng màu hiện hành (đọc từ theme)
  // Kiểu vẽ riêng của từng theme (đọc từ token --cfk-chart-*). Không khai báo token = giao diện mặc định.
  var _CFC_SKIN_DEFAULT = { bar: 'fade', radius: 6, gridDash: [3, 5], gridColor: '', base: 'line', point: 'circle', plate: 'none', caps: false, tick: 10, brass: '', tipR: 12, badgeR: 9 };
  var _cfcSk = _CFC_SKIN_DEFAULT;
  var _cfcSig = '';                                     // chữ ký theme lần vẽ gần nhất (để tránh vẽ lại thừa)
  var _cfcWatchOn = false;
  var _cfcCur = null;                                   // { s, st, curIdx } của lần vẽ gần nhất
  var _cfcHidden = { income: false, expense: false, net: false, avg: false };
  var _cfcKeys = ['income', 'expense', 'net', 'avg'];

  /** Chấm trên đường Ròng: ẩn ở kỳ không có giao dịch hoặc khi quá nhiều điểm */
  function _cfcPointRadius(c) {
    var base = (_cfcSk && _cfcSk.point === 'diamond') ? 4.8 : 3.5;   // ◆ cần lớn hơn chấm tròn một chút
    if (!_cfcCur) return base;
    var i = c.dataIndex, s = _cfcCur.s;
    if (_cfcCur.st.n > 20) return 0;
    return ((s.income[i] || 0) + (s.expense[i] || 0)) > 0 ? base : 0;
  }

  function _cfcMono() {
    var f = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim();
    return f || "'JetBrains Mono', monospace";
  }

  function _cfcPalette() {
    // Đọc từ .hub-cf-container: skin cashflow ánh xạ --success/--danger/... theo từng theme tại đây
    var host = document.querySelector('.hub-cf-container') || document.documentElement;
    var st = getComputedStyle(host);
    function v(name, fb) { return st.getPropertyValue(name).trim() || fb; }
    return {
      income: v('--success', '#44ff88'),
      expense: v('--danger', '#ff4466'),
      net: v('--warning', '#f5c451'),
      text: v('--text-primary', '#e8e8ed'),
      muted: v('--text-muted', '#8b8b9e'),
      surface: v('--bg-elevated', '#161616'),
      accent: v('--primary', v('--accent-primary', '#00f0ff'))
    };
  }

  function _cfcSkin() {
    var host = document.querySelector('.hub-cf-container') || document.documentElement;
    var st = getComputedStyle(host), D = _CFC_SKIN_DEFAULT;
    function v(n) { return st.getPropertyValue(n).trim(); }
    function num(n, fb) { var x = parseFloat(v(n)); return isFinite(x) ? x : fb; }
    var dash = v('--cfk-chart-grid').split(/[\s,]+/).map(parseFloat).filter(function (x) { return isFinite(x) && x >= 0; });
    return {
      bar: v('--cfk-chart-bar') === 'metal' ? 'metal' : D.bar,
      radius: num('--cfk-chart-radius', D.radius),
      gridDash: dash.length ? dash : D.gridDash,
      gridColor: v('--cfk-chart-grid-color') || D.gridColor,
      base: v('--cfk-chart-base') === 'double' ? 'double' : D.base,
      point: v('--cfk-chart-point') === 'diamond' ? 'diamond' : D.point,
      plate: v('--cfk-chart-plate') === 'brass' ? 'brass' : D.plate,
      caps: v('--cfk-chart-caps') === '1',
      tick: num('--cfk-chart-tick', D.tick),
      brass: v('--cfk-chart-brass') || D.brass,
      tipR: num('--cfk-chart-tip-r', D.tipR),
      badgeR: num('--cfk-chart-badge-r', D.badgeR)
    };
  }

  function _cfcSkinSig() {
    return (document.documentElement.getAttribute('data-theme') || '') + '|' +
      (document.body && document.body.classList.contains('theme-optimized') ? 'opt' : '');
  }

  /** Đổi theme / bật Optimize ở bất cứ đâu (kể cả Hub) hoặc font vừa tải xong → vẽ lại biểu đồ */
  function _cfcWatchSkin() {
    if (_cfcWatchOn) return;
    _cfcWatchOn = true;
    var raf = 0;
    function refresh(force) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        if (!_chart || !_chart.canvas) return;
        if (!force && _cfcSkinSig() === _cfcSig) return;
        _updateChart();
      });
    }
    try {
      var mo = new MutationObserver(function () { refresh(false); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      if (document.body) mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch (_) {}
    try {
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { refresh(true); });
    } catch (_) {}
  }

  /** Trộn hai màu (t = 0 → c1, t = 1 → c2) */
  function _cfcMix(c1, c2, t) {
    var a = _cfcRGB(c1), b = _cfcRGB(c2);
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }

  function _cfcGridColor(c) {
    var zero = !!(c.tick && c.tick.value === 0);
    if (zero) return _cfcSk.base === 'double' ? 'rgba(0,0,0,0)' : _cfcRgba(_cfcPal.text, 0.28);   // gạch đôi do plugin plate vẽ
    return _cfcSk.gridColor || _cfcRgba(_cfcPal.text, 0.07);
  }

  var _cfcColorCtx = null;
  function _cfcRGB(color) {
    var c = String(color || '').trim(), m;
    if ((m = c.match(/^#([0-9a-f]{3})$/i))) {
      return [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16)];
    }
    if ((m = c.match(/^#([0-9a-f]{6})/i))) {
      return [parseInt(m[1].substr(0, 2), 16), parseInt(m[1].substr(2, 2), 16), parseInt(m[1].substr(4, 2), 16)];
    }
    if ((m = c.match(/^rgba?\(([^)]+)\)/i))) {
      var p = m[1].split(/[ ,\/]+/).map(parseFloat);
      if (p.length >= 3 && !isNaN(p[0])) return [p[0], p[1], p[2]];
    }
    try { // hsl(), color-mix(), tên màu… → để trình duyệt chuẩn hoá
      if (!_cfcColorCtx) { var cv = document.createElement('canvas'); cv.width = cv.height = 1; _cfcColorCtx = cv.getContext('2d'); }
      if (_cfcColorCtx) {
        _cfcColorCtx.fillStyle = '#808080'; _cfcColorCtx.fillStyle = c;
        var s = _cfcColorCtx.fillStyle;
        if (s !== c && s.charAt(0) === '#') return _cfcRGB(s);
        if (/^rgb/i.test(s)) return _cfcRGB(s);
      }
    } catch (_) {}
    return [128, 128, 128];
  }

  function _cfcRgba(color, a) { var c = _cfcRGB(color); return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; }

  /** Nền cột dạng gradient dọc (đậm ở đỉnh, mờ dần xuống chân) */
  function _cfcBarFill(key) {
    return function (c) {
      var chart = c.chart, area = chart.chartArea, col = _cfcPal[key];
      if (!area) return _cfcRgba(col, 0.75);
      var g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
      if (_cfcSk.bar === 'metal') {            // kim loại nóng chảy: đỉnh sáng như đèn rọi, chân tối
        g.addColorStop(0, _cfcMix(col, '#fff0d2', 0.55));
        g.addColorStop(0.45, _cfcRgba(col, 0.96));
        g.addColorStop(1, _cfcRgba(_cfcMix(col, '#2a1408', 0.5), 0.6));
        return g;
      }
      g.addColorStop(0, _cfcRgba(col, 0.95));
      g.addColorStop(1, _cfcRgba(col, 0.22));
      return g;
    };
  }

  /** Áp màu theo theme hiện tại (gọi mỗi lần cập nhật nên đổi theme là tự đổi màu) */
  function _cfcApplyTheme() {
    if (!_chart) return;
    var P = _cfcPal, ds = _chart.data.datasets, o = _chart.options;

    ds[2].borderColor = P.net;
    ds[2].backgroundColor = P.net;
    ds[2].pointBackgroundColor = P.surface;
    ds[2].pointBorderColor = P.net;
    ds[2].pointHoverBackgroundColor = P.net;
    ds[2].pointHoverBorderColor = P.surface;
    ds[3].borderColor = _cfcRgba(P.expense, 0.75);
    ds[3].backgroundColor = _cfcRgba(P.expense, 0.75);

    var tip = o.plugins.tooltip;
    tip.backgroundColor = _cfcRgba(P.surface, 0.97);
    tip.borderColor = _cfcRgba(P.accent, 0.35);
    tip.borderWidth = 1;
    tip.titleColor = P.text;
    tip.bodyColor = _cfcRgba(P.text, 0.88);
    tip.footerColor = P.muted;

    o.scales.x.ticks.color = P.muted;
    o.scales.y.ticks.color = P.muted;
    o.scales.x.ticks.maxTicksLimit = (_chartFilter === 'day' || _chartFilter === 'month') ? 10 : 24;

    // ── Kiểu vẽ riêng của theme (token --cfk-chart-*) ──
    var K = _cfcSk, mono = _cfcMono(), brass = K.brass || P.accent, metal = K.bar === 'metal';
    [0, 1].forEach(function (i) {
      ds[i].borderRadius = metal ? { topLeft: K.radius, topRight: K.radius, bottomLeft: 0, bottomRight: 0 } : K.radius;
      ds[i].borderColor = metal ? _cfcMix(i === 0 ? P.income : P.expense, '#fff0d2', 0.75) : 'transparent';
      ds[i].borderWidth = metal ? { top: 1.5, right: 0, bottom: 0, left: 0 } : 0;   // viền đồng sáng trên đỉnh cột
    });
    ds[2].pointStyle = K.point === 'diamond' ? 'rectRot' : 'circle';
    [o.scales.x.ticks, o.scales.y.ticks].forEach(function (t) { t.font.family = mono; t.font.size = K.tick; });
    o.scales.y.grid.borderDash = K.gridDash;       // v3
    o.scales.y.grid.tickBorderDash = K.gridDash;   // v4 (đường lưới)
    o.scales.y.border.dash = K.gridDash;
    tip.titleFont.family = mono; tip.bodyFont.family = mono;
    tip.titleFont.size = K.tick + 1; tip.bodyFont.size = K.tick + 1.5;
    tip.cornerRadius = K.tipR;
    tip.borderColor = _cfcRgba(K.plate === 'brass' ? brass : P.accent, K.plate === 'brass' ? 0.6 : 0.35);
  }

  // ── Chart v2: plugins (vẽ trực tiếp lên canvas) ──────────────
  var _cfcCrosshairPlugin = {
    id: 'cfcCrosshair',
    beforeDatasetsDraw: function (chart) {
      var tt = chart.tooltip;
      if (!tt || typeof tt.getActiveElements !== 'function' || !_cfcPal) return;
      var act = tt.getActiveElements();
      if (!act.length) return;
      var a = chart.chartArea, n = chart.data.labels.length;
      if (!n) return;
      var w = Math.min((a.right - a.left) / n, 140);
      var x = chart.scales.x.getPixelForValue(act[0].index);
      var ctx = chart.ctx;
      ctx.save();
      ctx.fillStyle = _cfcRgba(_cfcPal.text, 0.06);
      ctx.fillRect(x - w / 2, a.top, w, a.bottom - a.top);
      ctx.restore();
    }
  };

  var _cfcMarkersPlugin = {
    id: 'cfcMarkers',
    beforeDatasetsDraw: function (chart) { // vệt sáng đánh dấu "kỳ đang xem"
      if (!_cfcCur || _cfcCur.curIdx < 0 || !_cfcPal) return;
      var a = chart.chartArea, n = chart.data.labels.length;
      if (!n) return;
      var w = Math.min((a.right - a.left) / n, 140);
      var x = chart.scales.x.getPixelForValue(_cfcCur.curIdx);
      var ctx = chart.ctx;
      ctx.save();
      var g = ctx.createLinearGradient(0, a.top, 0, a.bottom);
      g.addColorStop(0, _cfcRgba(_cfcPal.accent, 0.14));
      g.addColorStop(1, _cfcRgba(_cfcPal.accent, 0.02));
      ctx.fillStyle = g;
      ctx.fillRect(x - w / 2, a.top, w, a.bottom - a.top);
      ctx.fillStyle = _cfcPal.accent;       // mũi tên nhỏ phía trên
      ctx.beginPath();
      if (_cfcSk.point === 'diamond') { ctx.moveTo(x, a.top - 12); ctx.lineTo(x + 5, a.top - 7); ctx.lineTo(x, a.top - 2); ctx.lineTo(x - 5, a.top - 7); }
      else { ctx.moveTo(x - 4, a.top - 9); ctx.lineTo(x + 4, a.top - 9); ctx.lineTo(x, a.top - 3); }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    afterDatasetsDraw: function (chart) { // nhãn "đỉnh chi tiêu"
      if (!_cfcCur || !_cfcPal) return;
      var st = _cfcCur.st;
      if (st.peakIdx < 0 || st.n < 3 || _cfcHidden.expense) return;
      var meta = chart.getDatasetMeta(1);
      var bar = meta && meta.data && meta.data[st.peakIdx];
      if (!bar) return;
      var incMeta = chart.getDatasetMeta(0);
      var incBar = (!_cfcHidden.income && incMeta && incMeta.data) ? incMeta.data[st.peakIdx] : null;
      var topY = incBar ? Math.min(bar.y, incBar.y) : bar.y;
      var cx = incBar ? (bar.x + incBar.x) / 2 : bar.x;
      var ctx = chart.ctx, a = chart.chartArea;
      var text = (_cfcSk.point === 'diamond' ? '◆ ' : '') + _formatCompactVND(st.peakVal);
      ctx.save();
      ctx.font = '600 ' + Math.max(10, _cfcSk.tick - 1) + 'px ' + _cfcMono();
      var tw = ctx.measureText(text).width, padX = 7, h = 18, w = tw + padX * 2;
      var x = Math.min(Math.max(cx - w / 2, a.left), a.right - w);
      var y = Math.max(topY - h - 6, 2);
      var r = Math.min(_cfcSk.badgeR, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
      ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
      ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
      ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
      ctx.fillStyle = _cfcRgba(_cfcPal.expense, 0.16);
      ctx.fill();
      ctx.strokeStyle = _cfcRgba(_cfcPal.expense, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = _cfcPal.expense;
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
      ctx.restore();
    }
  };

  /** "Bảng đồng thau" (Ember Noir): sống trục trái + vạch chia như đồng hồ đo + gạch đôi ở đường 0 */
  var _cfcPlatePlugin = {
    id: 'cfcPlate',
    afterDatasetsDraw: function (chart) {
      if (_cfcSk.plate !== 'brass' || !_cfcPal) return;
      var a = chart.chartArea, y = chart.scales && chart.scales.y;
      if (!a || !y) return;
      var brass = _cfcSk.brass || _cfcPal.accent, ctx = chart.ctx, px = [];
      (y.ticks || []).forEach(function (t) { px.push(y.getPixelForValue(t.value)); });
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = _cfcRgba(brass, 0.55);
      ctx.beginPath();
      ctx.moveTo(a.left + 0.5, a.top); ctx.lineTo(a.left + 0.5, a.bottom);                  // sống
      px.forEach(function (py, i) {
        var yy = Math.round(py) + 0.5;
        ctx.moveTo(a.left, yy); ctx.lineTo(a.left + 8, yy);                                  // vạch chính
        if (i > 0) { var my = Math.round((py + px[i - 1]) / 2) + 0.5; ctx.moveTo(a.left, my); ctx.lineTo(a.left + 4, my); }   // vạch phụ
      });
      ctx.stroke();
      if (_cfcSk.base === 'double' && y.min <= 0 && y.max >= 0) {                           // gạch đôi tại 0
        var y0 = Math.round(y.getPixelForValue(0));
        ctx.strokeStyle = _cfcRgba(brass, 0.8);
        ctx.beginPath();
        ctx.moveTo(a.left, y0 - 1.5); ctx.lineTo(a.right, y0 - 1.5);
        ctx.moveTo(a.left, y0 + 2.5); ctx.lineTo(a.right, y0 + 2.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  // ── Chart v2: dữ liệu ────────────────────────────────────────
  var _CFC_KEYS = ['income', 'expense', 'cashIn', 'cashOut', 'bankIn', 'bankOut'];

  function _cfcPad(n) { return String(n).padStart(2, '0'); }

  /** Tháng đang xem có phải tháng hiện tại không (chế độ 'month' = các ngày của đúng tháng này) */
  function _cfcViewingCurrentMonth() {
    var ym = _currentMonth || _currentYearMonth(), now = new Date();
    return ym.year === now.getFullYear() && ym.month === now.getMonth() + 1;
  }

  /** Lấy dữ liệu từ _dataZoom() rồi lấp các tháng/năm không có giao dịch để trục thời gian liên tục */
  function _cfcBuildSeries() {
    var d = _dataZoom();
    var s = {
      filter: _chartFilter, labels: d.labels.slice(),
      income: d.incomeData.slice(), expense: d.expenseData.slice(),
      cashIn: d.cashIncomeData.slice(), cashOut: d.cashExpenseData.slice(),
      bankIn: d.bankIncomeData.slice(), bankOut: d.bankExpenseData.slice()
    };
    var n = s.labels.length;
    if (n === 0 || _chartFilter !== 'year') return s;   // 'day' / 'month' là chuỗi ngày liên tục, không cần lấp

    var now = new Date(), idxOf, labelOf, endMin;
    idxOf = function (l) { return parseInt(l, 10); };
    labelOf = function (k) { return String(k); };
    endMin = now.getFullYear();

    var map = {};
    s.labels.forEach(function (l, i) { map[idxOf(l)] = i; });
    var first = idxOf(s.labels[0]);
    var last = Math.max(idxOf(s.labels[n - 1]), endMin);
    var span = 20;                                       // tối đa 20 năm gần nhất
    if (last - first + 1 > span) first = last - span + 1;

    var res = { filter: s.filter, labels: [] };
    _CFC_KEYS.forEach(function (k) { res[k] = []; });
    for (var k = first; k <= last; k++) {
      res.labels.push(labelOf(k));
      var i = map[k];
      _CFC_KEYS.forEach(function (key) { res[key].push(i === undefined ? 0 : s[key][i]); });
    }
    return res;
  }

  function _cfcStats(s) {
    var n = s.labels.length;
    var st = { n: n, totalIn: 0, totalOut: 0, active: 0, peakIdx: -1, peakVal: 0 };
    s.net = [];
    for (var i = 0; i < n; i++) {
      var inc = s.income[i] || 0, exp = s.expense[i] || 0;
      s.net.push(inc - exp);
      st.totalIn += inc; st.totalOut += exp;
      if (inc + exp > 0) st.active++;
      if (exp > st.peakVal) { st.peakVal = exp; st.peakIdx = i; }
    }
    st.net = st.totalIn - st.totalOut;
    st.rate = st.totalIn > 0 ? (st.net / st.totalIn) * 100 : null;
    st.avgIn = st.active ? st.totalIn / st.active : 0;
    st.avgOut = st.active ? st.totalOut / st.active : 0;
    st.lastOut = n ? (s.expense[n - 1] || 0) : 0;
    var prevOut = n > 1 ? (s.expense[n - 2] || 0) : 0;
    st.delta = prevOut > 0 ? ((st.lastOut - prevOut) / prevOut) * 100 : null;

    var now = new Date(), lastLabel = n ? s.labels[n - 1] : '';
    st.ongoing = s.filter === 'day' ? n > 0
      : (s.filter === 'year' ? lastLabel === String(now.getFullYear())
        : (n > 0 && _cfcViewingCurrentMonth()));
    return st;
  }

  function _cfcCurrentIndex(s) {
    if (!s.labels.length) return -1;
    if (s.filter === 'day') return s.labels.length - 1;
    var ym = _currentMonth || _currentYearMonth();
    if (s.filter === 'month') return _cfcViewingCurrentMonth() ? s.labels.length - 1 : -1;   // đánh dấu hôm nay; tháng quá khứ không đánh dấu
    return s.labels.indexOf(String(ym.year));
  }

  function _cfcTitle(label) {
    if (_chartFilter === 'day' || _chartFilter === 'month') return _t('cfcDay') + ' ' + label;   // nhãn là ngày DD/MM
    return _t('cfdYear') + ' ' + label;
  }

  function _cfcFill(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (_, k) { return vars[k] !== undefined ? vars[k] : ''; });
  }

  // ── Chart v2: phần HTML phụ (thống kê, chú giải, tiêu đề phụ) ─
  function _cfcRenderExtras(s, st, hasData) {
    var P = _cfcPal, e = _escHtml;

    var sub = _qs('#cfc-sub');
    if (sub) {
      var unit = _chartFilter === 'day' ? _t('chartDay') : (_chartFilter === 'year' ? _t('chartYear') : _t('chartMonth'));
      sub.textContent = hasData
        ? unit + ' · ' + _cfcFill(_t('cfcPeriods'), { n: st.n }) + ' · ' + s.labels[0] + (st.n > 1 ? ' – ' + s.labels[st.n - 1] : '')
        : unit;
    }

    var canvas = _qs('#hub-cf-chart-canvas');
    if (canvas) canvas.setAttribute('aria-label', hasData ? _cfcFill(_t('cfcAria'), { n: st.n }) : _t('cfcEmptyTitle'));

    var kpis = _qs('#cfc-kpis');
    if (kpis) {
      if (!hasData) { kpis.innerHTML = ''; }
      else {
        var netPos = st.net >= 0;
        var delta = '';
        if (st.delta !== null) {
          var up = st.delta > 0;
          delta = '<span class="cfc-delta ' + (Math.abs(st.delta) < 1 ? '' : (up ? 'is-bad' : 'is-good')) + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(Math.round(st.delta)) + '%</span> ' + e(_t('cfcVsPrev'));
        } else delta = e(_t('cfcLatest'));
        kpis.innerHTML =
          _cfcKpi('in', _t('cfcTotalIn'), _formatVNFull(st.totalIn), _cfcFill(_t('cfcAvgPerPeriod'), { v: _formatCompactVND(st.avgIn) }), P.income) +
          _cfcKpi('out', _t('cfcTotalOut'), _formatVNFull(st.totalOut), st.peakIdx >= 0 ? _cfcFill(_t('cfcPeak'), { label: s.labels[st.peakIdx], v: _formatCompactVND(st.peakVal) }) : '—', P.expense) +
          _cfcKpi('net', _t('cfcNetFlow'), (netPos ? '+' : '') + _formatVNFull(st.net), st.rate !== null ? _cfcFill(_t('cfcSavingsRate'), { v: st.rate.toFixed(1) + '%' }) : '—', netPos ? P.income : P.expense) +
          _cfcKpi('last', _cfcFill(_t('cfcLastExpense'), { label: s.labels[st.n - 1] }), _formatVNFull(st.lastOut), delta + (st.ongoing ? ' · <em>' + e(_t('cfcOngoing')) + '</em>' : ''), P.net, true);
      }
    }

    var lg = _qs('#cfc-legend');
    if (lg) {
      var items = [
        ['income', _t('chartIncome'), P.income, 'bar'],
        ['expense', _t('chartExpense'), P.expense, 'bar'],
        ['net', _t('cfcNet'), P.net, 'line'],
        ['avg', _t('cfcAvgExpense'), P.expense, 'dash']
      ];
      lg.innerHTML = items.map(function (it) {
        var off = !!_cfcHidden[it[0]];
        return '<button type="button" class="cfc-chip' + (off ? ' is-off' : '') + '" data-key="' + it[0] + '" aria-pressed="' + (!off) + '">' +
          '<i class="cfc-swatch cfc-swatch--' + it[3] + '" style="--c:' + e(it[2]) + '"></i><span>' + e(it[1]) + '</span></button>';
      }).join('');
    }

    var hint = _qs('#cfc-hint');
    if (hint) hint.textContent = _t('cfcHint');
  }

  function _cfcKpi(kind, label, value, sub, color, subIsHtml) {
    return '<div class="cfc-kpi cfc-kpi--' + kind + '" style="--c:' + _escHtml(color) + '">' +
      '<span class="cfc-kpi__label">' + _escHtml(label) + '</span>' +
      '<strong class="cfc-kpi__value">' + _escHtml(value) + '</strong>' +
      '<span class="cfc-kpi__sub">' + (subIsHtml ? sub : _escHtml(sub)) + '</span>' +
    '</div>';
  }

  function _cfcBindLegend() {
    var lg = _qs('#cfc-legend');
    if (!lg || lg.dataset.bound) return;
    lg.dataset.bound = '1';
    lg.addEventListener('click', function (ev) {
      var chip = ev.target.closest('.cfc-chip');
      if (!chip) return;
      var key = chip.getAttribute('data-key');
      if (!(key in _cfcHidden)) return;
      _cfcHidden[key] = !_cfcHidden[key];
      chip.classList.toggle('is-off', _cfcHidden[key]);
      chip.setAttribute('aria-pressed', String(!_cfcHidden[key]));
      if (_chart) {
        _chart.data.datasets[_cfcKeys.indexOf(key)].hidden = _cfcHidden[key];
        _chart.update();
      }
    });
  }

  function _updateChart() {
    if (!_chart || !_chart.canvas) return;

    _cfcPal = _cfcPalette();
    _cfcSk = _cfcSkin();
    _cfcSig = _cfcSkinSig();
    var s = _cfcBuildSeries();
    var st = _cfcStats(s);
    var hasData = st.n > 0 && (st.totalIn + st.totalOut) > 0;
    _cfcCur = { s: s, st: st, curIdx: _cfcCurrentIndex(s) };

    var ds = _chart.data.datasets;
    _chart.data.labels = s.labels;
    ds[0].label = _t('chartIncome');     ds[0].data = s.income;
    ds[1].label = _t('chartExpense');    ds[1].data = s.expense;
    ds[2].label = _t('cfcNet');          ds[2].data = s.net;
    ds[3].label = _t('cfcAvgExpense');   ds[3].data = s.labels.map(function () { return st.avgOut; });
    ds[2].cubicInterpolationMode = st.n > 20 ? 'default' : 'monotone';   // dữ liệu thưa theo ngày → nối thẳng cho dễ đọc
    for (var i = 0; i < ds.length; i++) ds[i].hidden = !!_cfcHidden[_cfcKeys[i]];

    _cfcApplyTheme();

    var empty = _qs('#cfc-empty');
    if (empty) empty.hidden = hasData;
    _cfcRenderExtras(s, st, hasData);

    _chart.update();
  }

  function _dataZoom() {
    var labels = [];
    var incomeData = [];
    var expenseData = [];
    var cashIncomeData = [];
    var cashExpenseData = [];
    var bankIncomeData = [];
    var bankExpenseData = [];
    var uncategorizedIncomeData = [];
    var uncategorizedExpenseData = [];

    if (!_data || !_data.transactions || _data.transactions.length === 0) {
      return {
        labels: labels,
        incomeData: incomeData,
        expenseData: expenseData,
        cashIncomeData: cashIncomeData,
        cashExpenseData: cashExpenseData,
        bankIncomeData: bankIncomeData,
        bankExpenseData: bankExpenseData,
        uncategorizedIncomeData: uncategorizedIncomeData,
        uncategorizedExpenseData: uncategorizedExpenseData
      };
    }

    // Biểu đồ thu/chi chỉ vẽ thu/chi thật — cùng quy tắc với các thẻ tổng kết
    // (bỏ chuyển ví, chuyển tiết kiệm kiểu cũ, cho vay / thu hồi nợ)
    var trans = _data.transactions.filter(function (tx) { return _bgClassifyTx(tx) !== 'transfer'; });

    if (_chartFilter === 'day') {
      var dayMap = {};
      var now = new Date();
      for (var i = 29; i >= 0; i--) {
        var d = new Date(now);
        d.setDate(d.getDate() - i);
        var key = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
        dayMap[key] = { income: 0, expense: 0, cashIncome: 0, cashExpense: 0, bankIncome: 0, bankExpense: 0, uncategorizedIncome: 0, uncategorizedExpense: 0 };
      }

      trans.forEach(function (tx) {
        var key = String(tx.day).padStart(2, '0') + '/' + String(tx.month).padStart(2, '0');
        if (dayMap[key] !== undefined) {
          if (tx.type === 'income') {
            dayMap[key].income += tx.amount;
            if (tx.source === 'cash') dayMap[key].cashIncome += tx.amount;
            else if (tx.source === 'bank') dayMap[key].bankIncome += tx.amount;
            else if (tx.source === 'uncategorized') dayMap[key].uncategorizedIncome += tx.amount;
          } else {
            dayMap[key].expense += tx.amount;
            if (tx.source === 'cash') dayMap[key].cashExpense += tx.amount;
            else if (tx.source === 'bank') dayMap[key].bankExpense += tx.amount;
            else if (tx.source === 'uncategorized') dayMap[key].uncategorizedExpense += tx.amount;
          }
        }
      });

      Object.keys(dayMap).forEach(function (key) {
        labels.push(key);
        incomeData.push(dayMap[key].income);
        expenseData.push(dayMap[key].expense);
        cashIncomeData.push(dayMap[key].cashIncome);
        cashExpenseData.push(dayMap[key].cashExpense);
        bankIncomeData.push(dayMap[key].bankIncome);
        bankExpenseData.push(dayMap[key].bankExpense);
        uncategorizedIncomeData.push(dayMap[key].uncategorizedIncome);
        uncategorizedExpenseData.push(dayMap[key].uncategorizedExpense);
      });

    } else if (_chartFilter === 'month') {
      // CHỈ tháng đang xem (cùng _currentMonth với các thẻ tổng kết): từng ngày 01 → hôm nay
      // (tháng quá khứ: đến hết tháng). Tuyệt đối không lấy ngày/tháng của kỳ trước.
      var ymM = _currentMonth || _currentYearMonth();
      var nowM = new Date();
      var isCurM = ymM.year === nowM.getFullYear() && ymM.month === nowM.getMonth() + 1;
      var lastDayM = isCurM ? nowM.getDate() : new Date(ymM.year, ymM.month, 0).getDate();
      var monthTx = trans.filter(function (tx) { return tx.year === ymM.year && tx.month === ymM.month; });
      monthTx.forEach(function (tx) { if ((tx.day || 1) > lastDayM) lastDayM = Math.min(tx.day, 31); });   // giao dịch ghi trước ngày tương lai vẫn không bị rơi mất
      var dayBuckets = [];
      for (var dm = 1; dm <= lastDayM; dm++) {
        dayBuckets.push({ income: 0, expense: 0, cashIncome: 0, cashExpense: 0, bankIncome: 0, bankExpense: 0, uncategorizedIncome: 0, uncategorizedExpense: 0 });
      }
      monthTx.forEach(function (tx) {
        var b = dayBuckets[(tx.day || 1) - 1];
        if (!b) return;
        if (tx.type === 'income') {
          b.income += tx.amount;
          if (tx.source === 'cash') b.cashIncome += tx.amount;
          else if (tx.source === 'bank') b.bankIncome += tx.amount;
          else if (tx.source === 'uncategorized') b.uncategorizedIncome += tx.amount;
        } else {
          b.expense += tx.amount;
          if (tx.source === 'cash') b.cashExpense += tx.amount;
          else if (tx.source === 'bank') b.bankExpense += tx.amount;
          else if (tx.source === 'uncategorized') b.uncategorizedExpense += tx.amount;
        }
      });
      dayBuckets.forEach(function (b, bi) {
        labels.push(String(bi + 1).padStart(2, '0') + '/' + String(ymM.month).padStart(2, '0'));
        incomeData.push(b.income);
        expenseData.push(b.expense);
        cashIncomeData.push(b.cashIncome);
        cashExpenseData.push(b.cashExpense);
        bankIncomeData.push(b.bankIncome);
        bankExpenseData.push(b.bankExpense);
        uncategorizedIncomeData.push(b.uncategorizedIncome);
        uncategorizedExpenseData.push(b.uncategorizedExpense);
      });

    } else if (_chartFilter === 'year') {
      var yearMap = {};
      trans.forEach(function (tx) {
        if (!yearMap[tx.year]) yearMap[tx.year] = { income: 0, expense: 0, cashIncome: 0, cashExpense: 0, bankIncome: 0, bankExpense: 0, uncategorizedIncome: 0, uncategorizedExpense: 0 };
        if (tx.type === 'income') {
          yearMap[tx.year].income += tx.amount;
          if (tx.source === 'cash') yearMap[tx.year].cashIncome += tx.amount;
          else if (tx.source === 'bank') yearMap[tx.year].bankIncome += tx.amount;
          else if (tx.source === 'uncategorized') yearMap[tx.year].uncategorizedIncome += tx.amount;
        } else {
          yearMap[tx.year].expense += tx.amount;
          if (tx.source === 'cash') yearMap[tx.year].cashExpense += tx.amount;
          else if (tx.source === 'bank') yearMap[tx.year].bankExpense += tx.amount;
          else if (tx.source === 'uncategorized') yearMap[tx.year].uncategorizedExpense += tx.amount;
        }
      });

      var yearKeys = Object.keys(yearMap).sort();
      yearKeys.forEach(function (yr) {
        labels.push(String(yr));
        incomeData.push(yearMap[yr].income);
        expenseData.push(yearMap[yr].expense);
        cashIncomeData.push(yearMap[yr].cashIncome);
        cashExpenseData.push(yearMap[yr].cashExpense);
        bankIncomeData.push(yearMap[yr].bankIncome);
        bankExpenseData.push(yearMap[yr].bankExpense);
        uncategorizedIncomeData.push(yearMap[yr].uncategorizedIncome);
        uncategorizedExpenseData.push(yearMap[yr].uncategorizedExpense);
      });
    }

    return {
      labels: labels,
      incomeData: incomeData,
      expenseData: expenseData,
      cashIncomeData: cashIncomeData,
      cashExpenseData: cashExpenseData,
      bankIncomeData: bankIncomeData,
      bankExpenseData: bankExpenseData,
      uncategorizedIncomeData: uncategorizedIncomeData,
      uncategorizedExpenseData: uncategorizedExpenseData
    };
  }

  function _destroyChart() {
    if (_chart) {
      _chart.destroy();
      _chart = null;
    }
  }

  // ============================================================
  //   HEATMAP VIEW — Cyberpunk Calendar Heatmap
  // ============================================================

  /**
   * Compact VND formatting for heatmap cells (e.g., "500k", "1.2M", "50")
   */
  function _formatCompactVND(amount) {
    const n = Number(amount) || 0;
    const abs = Math.abs(n);
    if (abs >= 1e9) return (abs / 1e9).toFixed(1) + 'B';
    if (abs >= 1e6) return (abs / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return (abs / 1e3).toFixed(1) + 'k';
    return Math.round(abs).toLocaleString('vi-VN');
  }

  // ============================================================
  //   HEATMAP — ĐIỀU HƯỚNG THÁNG (xem lại tháng quá khứ)
  //   ------------------------------------------------------------
  //   Heatmap, bảng giao dịch và các thẻ tổng kết cùng dùng chung
  //   _currentMonth, nên đổi tháng ở đâu thì tất cả đều đổi theo.
  //   Mọi cách đổi tháng đều đi qua _goToMonth().
  // ============================================================

  var _heatmapPickerYear = null;   // năm đang hiển thị trong bộ chọn
  var _heatmapLastKey = null;      // YYYYMM của lần render trước (để biết có đổi tháng không)
  var _heatmapNavDir = 0;          // +1 tiến / -1 lùi (hướng hiệu ứng trượt)
  var _boundHeatmapPickerOutside = null;

  function _heatmapMonthNames(short) {
    if (_getCFLang() === 'vi') {
      return short
        ? ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12']
        : ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];
    }
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  }

  /** Chuyển tới một tháng bất kỳ (tự chuẩn hóa tháng 0 / 13...). */
  function _goToMonth(year, month) {
    var d = new Date(year, month - 1, 1);
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    if (y === _currentMonth.year && m === _currentMonth.month) return;

    _heatmapNavDir = (y * 12 + m) > (_currentMonth.year * 12 + _currentMonth.month) ? 1 : -1;

    // Bộ lọc "đúng 1 ngày" do click ô heatmap tạo ra sẽ vô nghĩa ở tháng khác → bỏ
    var df = _txTableState.date;
    if (df.from !== null && df.from === df.to) { df.from = null; df.to = null; }

    _currentMonth.year = y;
    _currentMonth.month = m;
    _renderAllViews();
  }

  /** Tiến / lùi n tháng so với tháng đang xem. */
  function _shiftMonth(delta) {
    _goToMonth(_currentMonth.year, _currentMonth.month + delta);
  }

  /** Đồng bộ trạng thái nút: hiện "Tháng này" khi đang xem tháng khác. */
  function _syncHeatmapNav() {
    var todayBtn = _qs('#hub-cf-heatmap-today');
    if (todayBtn) {
      var now = _currentYearMonth();
      todayBtn.hidden = (now.year === _currentMonth.year && now.month === _currentMonth.month);
      todayBtn.textContent = _t('heatmapThisMonth');
    }
    var prev = _qs('#hub-cf-heatmap-prev');
    var next = _qs('#hub-cf-heatmap-next');
    var pick = _qs('#hub-cf-heatmap-month-btn');
    if (prev) { prev.title = _t('heatmapPrevMonth'); prev.setAttribute('aria-label', _t('heatmapPrevMonth')); }
    if (next) { next.title = _t('heatmapNextMonth'); next.setAttribute('aria-label', _t('heatmapNextMonth')); }
    if (pick) { pick.title = _t('heatmapPickMonth'); }

    var picker = _qs('#hub-cf-heatmap-picker');
    if (picker && !picker.hidden) _renderHeatmapPicker();
  }

  /** Vẽ bộ chọn tháng: lưới 12 tháng + bước chuyển năm. */
  function _renderHeatmapPicker() {
    var picker = _qs('#hub-cf-heatmap-picker');
    if (!picker) return;

    var year = _heatmapPickerYear !== null ? _heatmapPickerYear : _currentMonth.year;
    var now = _currentYearMonth();
    var names = _heatmapMonthNames(true);

    // Tháng nào trong năm này có chi tiêu → chấm nhỏ
    var hasData = {};
    ((_data && _data.transactions) || []).forEach(function (tx) {
      if (_bgClassifyTx(tx) === 'expense' && tx.year === year) hasData[tx.month] = true;
    });

    var html = '';
    html += '<div class="hub-cf-heatmap-picker-year">';
    html +=   '<button type="button" class="hub-cf-heatmap-nav-btn" data-year-step="-1" aria-label="' + _escHtml(_t('heatmapPrevYear')) + '" title="' + _escHtml(_t('heatmapPrevYear')) + '">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg></button>';
    html +=   '<span class="hub-cf-heatmap-picker-year-label">' + year + '</span>';
    html +=   '<button type="button" class="hub-cf-heatmap-nav-btn" data-year-step="1" aria-label="' + _escHtml(_t('heatmapNextYear')) + '" title="' + _escHtml(_t('heatmapNextYear')) + '">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg></button>';
    html += '</div>';

    html += '<div class="hub-cf-heatmap-picker-grid" role="group">';
    for (var m = 1; m <= 12; m++) {
      var cls = 'hub-cf-heatmap-picker-month';
      var selected = (year === _currentMonth.year && m === _currentMonth.month);
      if (selected) cls += ' is-selected';
      if (year === now.year && m === now.month) cls += ' is-now';
      if (hasData[m]) cls += ' has-data';
      html += '<button type="button" class="' + cls + '" data-month="' + m + '" aria-pressed="' + selected + '">' + names[m - 1] + '</button>';
    }
    html += '</div>';

    html += '<div class="hub-cf-heatmap-picker-legend"><span class="hub-cf-heatmap-picker-dot" aria-hidden="true"></span>' +
              _escHtml(_t('heatmapHasData')) + '</div>';

    picker.innerHTML = html;
  }

  function _openHeatmapPicker() {
    var picker = _qs('#hub-cf-heatmap-picker');
    var btn = _qs('#hub-cf-heatmap-month-btn');
    if (!picker || !btn) return;
    _hideHeatmapTooltip();
    _heatmapPickerYear = _currentMonth.year;
    _renderHeatmapPicker();
    picker.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  }

  function _closeHeatmapPicker(refocus) {
    var picker = document.getElementById('hub-cf-heatmap-picker');
    if (!picker || picker.hidden) return;
    picker.hidden = true;
    var btn = document.getElementById('hub-cf-heatmap-month-btn');
    if (btn) {
      btn.setAttribute('aria-expanded', 'false');
      if (refocus) btn.focus();
    }
  }

  /** Gắn sự kiện cho cụm điều hướng trong header heatmap. */
  function _bindHeatmapNav() {
    var prev = _qs('#hub-cf-heatmap-prev');
    var next = _qs('#hub-cf-heatmap-next');
    var pick = _qs('#hub-cf-heatmap-month-btn');
    var today = _qs('#hub-cf-heatmap-today');
    var picker = _qs('#hub-cf-heatmap-picker');

    if (prev) prev.addEventListener('click', function () { _shiftMonth(-1); });
    if (next) next.addEventListener('click', function () { _shiftMonth(1); });

    if (today) {
      today.addEventListener('click', function () {
        var now = _currentYearMonth();
        _goToMonth(now.year, now.month);
        _closeHeatmapPicker();
      });
    }

    if (pick && picker) {
      pick.addEventListener('click', function () {
        if (picker.hidden) _openHeatmapPicker(); else _closeHeatmapPicker();
      });

      // Ủy quyền sự kiện cho các nút bên trong bộ chọn (nội dung được vẽ lại liên tục)
      picker.addEventListener('click', function (e) {
        var stepBtn = e.target.closest('[data-year-step]');
        if (stepBtn) {
          _heatmapPickerYear = (_heatmapPickerYear !== null ? _heatmapPickerYear : _currentMonth.year) +
                               parseInt(stepBtn.getAttribute('data-year-step'), 10);
          _renderHeatmapPicker();
          return;
        }
        var monthBtn = e.target.closest('[data-month]');
        if (monthBtn) {
          var y = _heatmapPickerYear !== null ? _heatmapPickerYear : _currentMonth.year;
          _goToMonth(y, parseInt(monthBtn.getAttribute('data-month'), 10));
          _closeHeatmapPicker(true);
        }
      });
    }

    // Bấm ra ngoài thì đóng bộ chọn (listener toàn cục: gỡ bản cũ trước khi gắn bản mới)
    if (_boundHeatmapPickerOutside) {
      document.removeEventListener('pointerdown', _boundHeatmapPickerOutside);
    }
    _boundHeatmapPickerOutside = function (e) {
      var pk = document.getElementById('hub-cf-heatmap-picker');
      if (!pk || pk.hidden) return;
      var btn = document.getElementById('hub-cf-heatmap-month-btn');
      if (pk.contains(e.target) || (btn && btn.contains(e.target))) return;
      _closeHeatmapPicker();
    };
    document.addEventListener('pointerdown', _boundHeatmapPickerOutside);
  }

  /**
   * Initialize heatmap view toggle
   */
  function _initHeatmapToggle() {
    const chartView = _qs('#hub-cf-chart-view');
    const heatmapView = _qs('#hub-cf-heatmap-view');
    const toggleBtns = _qsAll('.hub-cf-view-toggle-btn');

    if (!chartView || !heatmapView || !toggleBtns.length) return;

    toggleBtns.forEach(btn => {
      btn.addEventListener('click', function() {
        const view = this.dataset.view;
        if (view === _heatmapView) return;

        _heatmapView = view;

        // Update toggle buttons
        toggleBtns.forEach(b => {
          const isActive = b.dataset.view === view;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-pressed', isActive);
        });

        // Show/hide views
        chartView.style.display = view === 'chart' ? 'block' : 'none';
        heatmapView.style.display = view === 'heatmap' ? 'block' : 'none';
        _hideHeatmapTooltip();

        // Render heatmap if switching to it
        if (view === 'heatmap') {
          _renderHeatmap();
        } else {
          _updateChart();
        }
      });
    });

    // Month navigation + month picker inside the heatmap header
    _bindHeatmapNav();

    // Initialize daily limit editor
    const editLimitBtn = _qs('#hub-cf-heatmap-limit-pill');
    if (editLimitBtn) {
      editLimitBtn.addEventListener('click', _setDailyLimit);
      editLimitBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          _setDailyLimit();
        }
      });
    }
  }

  /**
   * Render the cyberpunk heatmap for the current month
   */
  function _renderHeatmap() {
    const grid = _qs('#hub-cf-heatmap-grid');
    const monthLabel = _qs('#hub-cf-heatmap-month-label');
    const limitValue = _qs('#hub-cf-heatmap-limit-value');

    if (!grid || !monthLabel || !limitValue) return;

    // Get current month/year
    const year = _currentMonth.year;
    const month = _currentMonth.month; // 1-12

    // Update month label
    const months = _heatmapMonthNames(false);
    monthLabel.textContent = `${months[month - 1]} ${year}`;
    _syncHeatmapNav();

    // Get daily limit for this month
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const dailyLimit = _cashFlowMeta.dailyLimits && _cashFlowMeta.dailyLimits[monthKey]
      ? _cashFlowMeta.dailyLimits[monthKey]
      : 500000; // Default 500k VND

    limitValue.textContent = _formatCompactVND(dailyLimit);

    // Get expense data for each day of the month
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0 = Sunday

    // Calculate daily expenses
    const dailyExpenses = {};
    const dailyTopCategories = {};

    const monthTxs = _getMonthTransactions(year, month);
    monthTxs.forEach(tx => {
      if (_bgClassifyTx(tx) !== 'expense') return;   // chuyển ví / tiết kiệm không phải chi tiêu trong ngày
      const day = tx.day;
      if (!dailyExpenses[day]) dailyExpenses[day] = 0;
      dailyExpenses[day] += tx.amount || 0;

      // Track top category per day
      if (!dailyTopCategories[day]) dailyTopCategories[day] = {};
      const cat = tx.category;
      dailyTopCategories[day][cat] = (dailyTopCategories[day][cat] || 0) + (tx.amount || 0);
    });

    // Find top category for each day
    const dayTopCategory = {};
    Object.keys(dailyTopCategories).forEach(day => {
      const cats = dailyTopCategories[day];
      let topCat = null, topAmt = 0;
      Object.entries(cats).forEach(([catId, amt]) => {
        if (amt > topAmt) { topAmt = amt; topCat = catId; }
      });
      if (topCat) dayTopCategory[day] = { id: topCat, amount: topAmt };
    });

    // Build heatmap grid
    let html = '';

    // Day headers (Mon-Sun)
    const dayHeaders = _getCFLang() === 'vi'
      ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    html += '<div class="hub-cf-heatmap-day-headers">';
    dayHeaders.forEach(d => {
      html += `<div class="hub-cf-heatmap-day-header">${d}</div>`;
    });
    html += '</div>';

    html += '<div class="hub-cf-heatmap-cells" role="grid">';

    // Empty cells before first day (adjust for Monday start)
    const mondayStart = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    for (let i = 0; i < mondayStart; i++) {
      html += '<div class="hub-cf-heatmap-cell hub-cf-heatmap-cell--empty" aria-hidden="true"></div>';
    }

    // Day cells
    for (let day = 1; day <= daysInMonth; day++) {
      const spent = dailyExpenses[day] || 0;
      const ratio = dailyLimit > 0 ? spent / dailyLimit : 0;
      let level = 0;

      if (spent === 0) level = 0;
      else if (ratio < 0.5) level = 1;
      else if (ratio < 1.0) level = 2;
      else level = 3;

      const topCat = dayTopCategory[day];
      const topCatName = topCat ? _categoryDisplayName(topCat.id, 'expense') : '';
      const topCatAmt = topCat ? _formatCompactVND(topCat.amount) : '';

      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isToday = dateStr === _todayISO();

      html += `<div class="hub-cf-heatmap-cell hub-cf-heatmap-cell--level-${level} ${isToday ? 'hub-cf-heatmap-cell--today' : ''}"
                  data-day="${day}"
                  data-date="${dateStr}"
                  data-spent="${spent}"
                  data-limit="${dailyLimit}"
                  data-level="${level}"
                  data-top-category="${_escHtml(topCatName)}"
                  data-top-category-amt="${_escHtml(topCatAmt)}"
                  role="gridcell"
                  tabindex="0"
                  aria-label="${_escHtml(`${day}/${month}: ${_formatVND(spent)} spent`)}">`;
      html += `<span class="hub-cf-heatmap-cell-day">${day}</span>`;
      if (spent > 0) {
        html += `<span class="hub-cf-heatmap-cell-amount">${_formatCompactVND(spent)}</span>`;
      }
      html += '</div>';
    }

    html += '</div>';
    grid.innerHTML = html;

    // Hiệu ứng trượt nhẹ khi đổi tháng (trượt theo hướng đang điều hướng)
    var monthKey2 = year * 100 + month;
    if (_heatmapLastKey !== null && _heatmapLastKey !== monthKey2 && _heatmapNavDir) {
      grid.setAttribute('data-dir', _heatmapNavDir > 0 ? 'next' : 'prev');
      grid.classList.remove('is-switching');
      void grid.offsetWidth; // restart animation
      grid.classList.add('is-switching');
    }
    _heatmapLastKey = monthKey2;
    _heatmapNavDir = 0;

    // Bind click events for filtering
    _bindHeatmapCellEvents();

    // Bind hover events for tooltip
    _bindHeatmapTooltipEvents();
  }

  /**
   * Bind click events on heatmap cells to filter ledger
   */
  function _bindHeatmapCellEvents() {
    const cells = _qsAll('.hub-cf-heatmap-cell:not(.hub-cf-heatmap-cell--empty)');
    cells.forEach(cell => {
      cell.addEventListener('click', function() {
        const day = parseInt(this.dataset.day, 10);
        if (!day) return;

        // Update filter state
        _txTableState.date.from = day;
        _txTableState.date.to = day;

        // Visual feedback
        cells.forEach(c => c.classList.remove('hub-cf-heatmap-cell--selected'));
        this.classList.add('hub-cf-heatmap-cell--selected');

        // Refresh ledger
        _refreshTransactions();

        // Scroll to ledger
        const ledger = _qs('.hub-cf-ledger');
        if (ledger) ledger.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      // Keyboard support
      cell.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.click();
        }
      });
    });
  }

  // ============================================================
  //   HEATMAP TOOLTIP ("Note" khi di chuột vào ô ngày)
  //   ------------------------------------------------------------
  //   - Gắn thẳng vào <body> + position: fixed  →  không bị ảnh hưởng
  //     bởi transform / backdrop-filter của .glass-card phía trên.
  //   - Luôn hiện TRÊN ô ngày, căn giữa theo ô. Tự lật xuống dưới nếu
  //     sát mép trên, tự dịch ngang nếu sát mép trái/phải màn hình.
  //   - Style nằm hoàn toàn trong styles.css (khối "HEATMAP TOOLTIP").
  // ============================================================

  var HEATMAP_TOOLTIP_ID = 'hub-cf-heatmap-tooltip';
  var _heatmapTooltipCell = null;          // ô đang được hiển thị tooltip
  var _heatmapTooltipGlobalBound = false;  // listener toàn cục chỉ bind 1 lần

  /** Lấy (hoặc tạo mới) phần tử tooltip trên <body>. */
  function _getHeatmapTooltip() {
    var el = document.getElementById(HEATMAP_TOOLTIP_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = HEATMAP_TOOLTIP_ID;
      el.className = 'hub-cf-heatmap-tooltip';
      el.setAttribute('role', 'tooltip');
      el.setAttribute('data-placement', 'top');
      el.setAttribute('data-level', '0');
      document.body.appendChild(el);
    }
    return el;
  }

  /** Ẩn tooltip (giữ lại phần tử để lần sau dùng lại). */
  function _hideHeatmapTooltip() {
    var tooltip = document.getElementById(HEATMAP_TOOLTIP_ID);
    if (tooltip) tooltip.classList.remove('hub-cf-heatmap-tooltip--visible');
    if (_heatmapTooltipCell) {
      _heatmapTooltipCell.removeAttribute('aria-describedby');
      _heatmapTooltipCell = null;
    }
  }

  /** Gỡ hẳn tooltip khỏi DOM (gọi khi rời module CashFlow). */
  function _removeHeatmapTooltip() {
    _hideHeatmapTooltip();
    var tooltip = document.getElementById(HEATMAP_TOOLTIP_ID);
    if (tooltip && tooltip.parentNode) tooltip.parentNode.removeChild(tooltip);
  }

  /** Dựng nội dung tooltip từ data-* của ô ngày. */
  function _buildHeatmapTooltipHTML(cell) {
    var spent     = parseInt(cell.dataset.spent, 10) || 0;
    var level     = parseInt(cell.dataset.level, 10) || 0;
    var topCat    = cell.dataset.topCategory || '';
    var topCatAmt = cell.dataset.topCategoryAmt || '';
    var lang      = _getCFLang();

    var dateObj = new Date(cell.dataset.date + 'T00:00:00');
    var formattedDate = dateObj.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });

    var html = '';
    html += '<div class="hub-cf-heatmap-tooltip-head">';
    html +=   '<span class="hub-cf-heatmap-tooltip-date">' + _escHtml(formattedDate) + '</span>';
    html +=   '<span class="hub-cf-heatmap-tooltip-badge">' + _escHtml(_t('heatmapLevel' + level)) + '</span>';
    html += '</div>';
    html += '<div class="hub-cf-heatmap-tooltip-body">';

    if (spent > 0) {
      html += '<div class="hub-cf-heatmap-tooltip-row">';
      html +=   '<span class="hub-cf-heatmap-tooltip-label">' + _escHtml(_t('heatmapTotalSpent')) + '</span>';
      html +=   '<strong class="hub-cf-heatmap-tooltip-value hub-cf-heatmap-tooltip-value--amount">' + _escHtml(_formatVND(spent)) + '</strong>';
      html += '</div>';

      if (topCat) {
        html += '<div class="hub-cf-heatmap-tooltip-row">';
        html +=   '<span class="hub-cf-heatmap-tooltip-label">' + _escHtml(_t('heatmapTopCategory')) + '</span>';
        html +=   '<span class="hub-cf-heatmap-tooltip-value">' + _escHtml(topCat) +
                    (topCatAmt ? '<small>(' + _escHtml(topCatAmt) + ')</small>' : '') + '</span>';
        html += '</div>';
      }
    } else {
      html += '<div class="hub-cf-heatmap-tooltip-empty">' + _escHtml(_t('heatmapNoExpense')) + '</div>';
    }

    html += '</div>';
    return html;
  }

  /**
   * Đặt tooltip nằm TRÊN ô ngày (tọa độ viewport, vì tooltip là position: fixed).
   * Lật xuống dưới nếu phía trên không đủ chỗ; kẹp ngang trong màn hình;
   * mũi tên luôn chỉ đúng vào tâm ô dù tooltip bị dịch.
   */
  function _positionHeatmapTooltip(tooltip, cell) {
    var GAP       = 10;  // khoảng cách ô ↔ tooltip (đã tính phần mũi tên)
    var MARGIN    = 8;   // cách mép màn hình tối thiểu
    var ARROW_PAD = 14;  // mũi tên không sát góc bo tròn

    // Đưa về góc (0,0) trước khi đo: phần tử fixed có left lớn sẽ bị co chiều rộng
    tooltip.style.left = '0px';
    tooltip.style.top  = '0px';

    var cellRect = cell.getBoundingClientRect();
    var tipW = tooltip.offsetWidth;
    var tipH = tooltip.offsetHeight;
    var vw   = document.documentElement.clientWidth;

    // Ngang: căn giữa theo ô, kẹp trong màn hình
    var centerX = cellRect.left + cellRect.width / 2;
    var left = Math.max(MARGIN, Math.min(centerX - tipW / 2, vw - tipW - MARGIN));

    // Dọc: mặc định phía trên ô; thiếu chỗ thì lật xuống dưới
    var placement = 'top';
    var top = cellRect.top - tipH - GAP;
    if (top < MARGIN) {
      placement = 'bottom';
      top = cellRect.bottom + GAP;
    }

    // Mũi tên: trỏ vào tâm ô, nhưng không vượt ra ngoài góc bo của tooltip
    var arrowX = Math.max(ARROW_PAD, Math.min(centerX - left, tipW - ARROW_PAD));

    tooltip.style.left = Math.round(left) + 'px';
    tooltip.style.top  = Math.round(top) + 'px';
    tooltip.style.setProperty('--tt-arrow-x', Math.round(arrowX) + 'px');
    tooltip.setAttribute('data-placement', placement);
  }

  /** Hiện tooltip cho một ô ngày. */
  function _showHeatmapTooltip(cell) {
    if (!cell || !cell.dataset.day) return;

    var tooltip = _getHeatmapTooltip();

    if (_heatmapTooltipCell && _heatmapTooltipCell !== cell) {
      _heatmapTooltipCell.removeAttribute('aria-describedby');
    }
    _heatmapTooltipCell = cell;

    tooltip.setAttribute('data-level', String(parseInt(cell.dataset.level, 10) || 0));
    tooltip.innerHTML = _buildHeatmapTooltipHTML(cell);
    _positionHeatmapTooltip(tooltip, cell);

    cell.setAttribute('aria-describedby', HEATMAP_TOOLTIP_ID);
    tooltip.classList.add('hub-cf-heatmap-tooltip--visible');
  }

  /** Listener toàn cục (bind 1 lần): tọa độ fixed sẽ cũ khi cuộn / đổi cỡ cửa sổ → ẩn đi. */
  function _bindHeatmapTooltipGlobalListeners() {
    if (_heatmapTooltipGlobalBound) return;
    _heatmapTooltipGlobalBound = true;

    window.addEventListener('scroll', _hideHeatmapTooltip, { passive: true, capture: true });
    window.addEventListener('resize', _hideHeatmapTooltip);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') _hideHeatmapTooltip();
    });
  }

  /**
   * Gắn sự kiện hover / focus cho các ô ngày của heatmap.
   * Được gọi sau mỗi lần _renderHeatmap() (ô cũ đã bị thay bằng ô mới).
   */
  function _bindHeatmapTooltipEvents() {
    // Grid vừa được render lại → ô đang hover (nếu có) đã bị gỡ khỏi DOM
    _hideHeatmapTooltip();
    _bindHeatmapTooltipGlobalListeners();

    _qsAll('.hub-cf-heatmap-cell:not(.hub-cf-heatmap-cell--empty)').forEach(function (cell) {
      cell.addEventListener('mouseenter', function () { _showHeatmapTooltip(this); });
      cell.addEventListener('mouseleave', _hideHeatmapTooltip);
      // Hỗ trợ bàn phím (ô có tabindex="0")
      cell.addEventListener('focus', function () { _showHeatmapTooltip(this); });
      cell.addEventListener('blur', _hideHeatmapTooltip);
    });
  }

  /**
   * Prompt user to set daily expense limit for current month
   */
  function _setDailyLimit() {
    const lang = _getCFLang();
    const monthKey = `${_currentMonth.year}-${String(_currentMonth.month).padStart(2, '0')}`;
    const currentLimit = _cashFlowMeta.dailyLimits && _cashFlowMeta.dailyLimits[monthKey]
      ? _cashFlowMeta.dailyLimits[monthKey]
      : 500000;

    const promptMsg = lang === 'vi'
      ? `Nhập hạn mức chi tiêu mỗi ngày cho ${_currentMonth.month}/${_currentMonth.year} (VND):`
      : `Set daily expense limit for ${_currentMonth.month}/${_currentMonth.year} (VND):`;

    const currentVal = currentLimit.toLocaleString('vi-VN');
    const raw = prompt(promptMsg, currentVal);

    if (raw === null) return; // User cancelled

    const clean = String(raw).replace(/[\s,.]/g, '');
    const newLimit = parseInt(clean, 10);

    if (isNaN(newLimit) || newLimit < 0) {
      _showToast(lang === 'vi' ? '❌ Số tiền không hợp lệ' : '❌ Invalid amount');
      return;
    }

    // Initialize dailyLimits object if needed
    if (!_cashFlowMeta.dailyLimits) {
      _cashFlowMeta.dailyLimits = {};
    }

    _cashFlowMeta.dailyLimits[monthKey] = newLimit;

    // Persist
    _debouncedPersistMeta();

    // Re-render heatmap
    _renderHeatmap();

    _showToast(lang === 'vi'
      ? `✅ Hạn mức hàng ngày: ${_formatVND(newLimit)}`
      : `✅ Daily limit: ${_formatVND(newLimit)}`);
  }

  /**
   * Re-render heatmap when month changes (call from month nav handlers)
   */
  function _refreshHeatmap() {
    if (_heatmapView === 'heatmap') {
      _renderHeatmap();
    } else {
      _heatmapNavDir = 0; // heatmap đang ẩn → không giữ hướng trượt cũ
    }
  }

// ============================================================
  //   AI FINANCIAL ADVISOR v2 (100% Bilingual EN / VI)
  //   ① Spending Plan — instant local computation
  //   ② Ask AI — multi-turn conversation + full financial context
  // ============================================================

  var AI_HISTORY_TURNS = 8;
  var AI_MAX_STORED = 60;
  var AI_TARGET_RATE_KEY = 'hub_cf_ai_target_rate';
  var AI_DEFAULT_TARGET_RATE = 20;

  var AI_BUCKETS = {
    needs:  { labelVI: 'Thiết yếu',              labelEN: 'Needs (Essentials)',     cats: ['nha-o', 'an-uong', 'di-chuyen', 'tieu-dung-thiet-yeu', 'suc-khoe'] },
    wants:  { labelVI: 'Mong muốn',              labelEN: 'Wants (Lifestyle)',      cats: ['tieu-dung-khac', 'doodad', 'cho-di', 'chi-phi-khac'] },
    growth: { labelVI: 'Tiết kiệm & phát triển', labelEN: 'Savings & Growth',       cats: ['tiet-kiem', 'phat-trien-ban-than'] }
  };

  var AI_PROMPTS_I18N = {
    vi: {
      summary:  'Tóm tắt thu chi tháng này và chỉ ra điều đáng chú ý nhất.',
      plan:     'Hãy lập kế hoạch chi tiêu chi tiết cho tháng sau dựa trên dữ liệu thu chi của tôi: ngân sách từng hạng mục, quy tắc chi tiêu và việc cần làm trong 7 ngày đầu.',
      cut:      'Tôi nên cắt giảm những khoản nào để đạt mục tiêu tiết kiệm? Cho tôi số tiền cụ thể cho từng khoản.',
      forecast: 'Dự báo chi tiêu và số tiền để dành được đến cuối tháng này, và cho tôi biết cần điều chỉnh gì.',
      cash:     'Phân tích dòng tiền mặt và ngân hàng của tôi. Tôi nên giữ bao nhiêu tiền mặt?',
      savings:  'Tôi đang có một khoản tiền tiết kiệm. Tôi nên làm gì để nó phát huy hiệu quả và không bị tiêu hao dần?',
      overCap:  'Tôi đã vượt trần chi tiêu tháng này. Hãy đưa ra phương án cứu vãn cụ thể cho những ngày còn lại.',
      goals:    'Các mục tiêu tiết kiệm của tôi có kịp hạn không? Với tốc độ hiện tại tôi cần điều chỉnh gì cho từng mục tiêu?',
      overIncome: 'Tôi đang chi nhiều hơn thu nhập. Hãy giúp tôi cân bằng lại thu chi với các bước cụ thể.',
      runway:   'Số dư hiện tại của tôi có đủ dùng đến cuối tháng không? Hãy đề xuất mức chi mỗi ngày để không bị hụt tiền.',
      spike:    'Chi tiêu 7 ngày gần đây của tôi tăng mạnh. Nguyên nhân có thể là gì và tôi nên làm gì để kéo lại?',
      bigSpend: 'Tôi vừa có một khoản chi lớn trong tháng. Tôi nên điều chỉnh chi tiêu những ngày còn lại thế nào?',
      housing:  'Chi phí nhà ở đang chiếm tỷ trọng lớn trong thu nhập của tôi. Tôi nên cân đối các khoản còn lại ra sao?',
      small:    'Các khoản chi nhỏ lặt vặt của tôi đang chiếm khá nhiều. Làm sao để giảm mà không ảnh hưởng sinh hoạt?',
      income:   'Thu nhập tháng này của tôi thấp hơn bình thường. Tôi nên điều chỉnh chi tiêu và ngân sách thế nào?',
      reserve:  'Quỹ dự phòng của tôi có đủ không? Tôi nên xây quỹ dự phòng thế nào với thu nhập hiện tại?'
    },
    en: {
      summary:  'Summarize my income and expenses this month and highlight the most notable insight.',
      plan:     'Build a detailed spending plan for next month based on my financial data: category budgets, spending rules, and a 7-day action checklist.',
      cut:      'Which expenses should I cut to reach my savings target? Give me specific VND amounts for each category.',
      forecast: 'Forecast my month-end spending and savings, and tell me what adjustments I should make now.',
      cash:     'Analyze my cash vs. bank flow. How much physical cash should I keep on hand?',
      savings:  'I have a savings balance. How should I allocate and protect it effectively?',
      overCap:  'I have exceeded my spending cap this month. Give me a concrete recovery plan for the remaining days.',
      goals:    'Are my savings goals on track? Based on my current pace, what should I adjust for each goal?',
      overIncome: 'I am spending more than I earn. Help me rebalance my income and expenses with concrete steps.',
      runway:   'Will my current balance last until the end of the month? Suggest a daily spending level so I do not run short.',
      spike:    'My spending over the last 7 days jumped. What could be the cause and how do I bring it back down?',
      bigSpend: 'I had a large expense this month. How should I adjust my spending for the remaining days?',
      housing:  'Housing takes a large share of my income. How should I balance my other spending?',
      small:    'Small everyday purchases make up a big part of my spending. How can I cut them without hurting my routine?',
      income:   'My income this month is lower than usual. How should I adjust my spending and budget?',
      reserve:  'Is my emergency fund enough? How should I build one with my current income?'
    }
  };

  var AI_CHIPS_I18N = {
    vi: [
      ['Tóm tắt tháng này', 'summary'],
      ['Lập kế hoạch tháng sau', 'plan'],
      ['Cắt giảm ở đâu?', 'cut'],
      ['Dự báo cuối tháng', 'forecast'],
      ['Tiền mặt vs Ngân hàng', 'cash'],
      ['Quản lý tiền tiết kiệm', 'savings'],
      ['Mục tiêu tiết kiệm', 'goals']
    ],
    en: [
      ['Summarize this month', 'summary'],
      ['Plan next month', 'plan'],
      ['Where to cut?', 'cut'],
      ['Month-end forecast', 'forecast'],
      ['Cash vs. Bank', 'cash'],
      ['Manage savings', 'savings'],
      ['Savings goals', 'goals']
    ]
  };

  function _getAIPrompt(key) {
    var lang = _getCFLang();
    var dict = AI_PROMPTS_I18N[lang] || AI_PROMPTS_I18N.vi;
    return dict[key] || AI_PROMPTS_I18N.vi[key] || '';
  }

  var AI_ICON = {
    spark:   '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    user:    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>',
    send:    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/></svg>',
    stop:    '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
    plus:    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    key:     '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3"/></svg>',
    copy:    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>',
    plan:    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    chat:    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z"/></svg>',
    info:    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    ok:      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/></svg>',
    warn:    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>',
    danger:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/></svg>'
  };

  function _aiGetTargetRate() {
    try {
      var v = parseInt(localStorage.getItem(AI_TARGET_RATE_KEY), 10);
      if (v >= 5 && v <= 80) return v;
    } catch (_) {}
    return AI_DEFAULT_TARGET_RATE;
  }

  function _aiSetTargetRate(v) {
    try { localStorage.setItem(AI_TARGET_RATE_KEY, String(v)); } catch (_) {}
  }

  function _aiShiftMonth(ym, delta) {
    var d = new Date(ym.year, ym.month - 1 + delta, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }

  function _aiClamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function _aiTime(ts) {
    try {
      var locale = _getCFLang() === 'en' ? 'en-US' : 'vi-VN';
      return new Date(ts || Date.now()).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    } catch (_) { return ''; }
  }

  function _aiMonthAgg(year, month) {
    var txs = _getMonthTransactions(year, month);
    var agg = { income: 0, spent: 0, saved: 0, byCat: {}, count: txs.length };
    txs.forEach(function (tx) {
      var amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        if (tx.category !== 'tiet-kiem' && tx.category !== 'thu-no' && tx.category !== 'Thu nợ') agg.income += amt;
      } else if (tx.category === 'tiet-kiem') {
        if (tx.source !== 'savings') agg.saved += amt;   // chân 'rút khỏi quỹ' của mục tiêu không phải tiền mới để dành
      } else if (tx.category === 'cho-vay') {
        /* cho vay: không tính là chi */
      } else {
        agg.spent += amt;
        agg.byCat[tx.category] = (agg.byCat[tx.category] || 0) + amt;
      }
    });
    // Chuyển vào quỹ tiết kiệm (tiền mới để dành); rút ra khỏi quỹ không tính
    _getMonthTransfers(year, month).forEach(function (tx) {
      if (tx.to === 'savings' && tx.from !== 'savings') agg.saved += Number(tx.amount) || 0;
    });
    return agg;
  }

  function _computeSpendingPlan() {
    if (!_data || !_data.transactions) return null;

    var lang = _getCFLang();
    var ym = _currentMonth || _currentYearMonth();
    var now = new Date();
    var nowIdx = now.getFullYear() * 12 + now.getMonth();
    var viewIdx = ym.year * 12 + (ym.month - 1);
    var isCurrent = viewIdx === nowIdx;
    var isFuture = viewIdx > nowIdx;
    var daysInMonth = new Date(ym.year, ym.month, 0).getDate();
    var daysElapsed = isCurrent ? now.getDate() : (isFuture ? 0 : daysInMonth);
    var remainingDays = isCurrent ? (daysInMonth - now.getDate() + 1) : 0;

    var cur = _aiMonthAgg(ym.year, ym.month);
    var prev = _aiMonthAgg(_aiShiftMonth(ym, -1).year, _aiShiftMonth(ym, -1).month);

    var hist = [1, 2, 3].map(function (k) {
      var s = _aiShiftMonth(ym, -k);
      return _aiMonthAgg(s.year, s.month).income;
    }).filter(function (v) { return v > 0; });
    var avgIncome = hist.length ? hist.reduce(function (a, b) { return a + b; }, 0) / hist.length : 0;
    var incomeIsEstimate = cur.income <= 0 && avgIncome > 0;
    var incomeBase = cur.income > 0 ? cur.income : avgIncome;

    var targetRate = _aiGetTargetRate();
    var spendCap = incomeBase * (1 - targetRate / 100);
    var remaining = spendCap - cur.spent;
    var safePerDay = remainingDays > 0 ? Math.max(0, remaining) / remainingDays : 0;
    var fixedSpent = cur.byCat['nha-o'] || 0;
    var burn = daysElapsed > 0 ? (cur.spent - fixedSpent) / daysElapsed : 0;
    var projectedSpend = isCurrent ? cur.spent + burn * (daysInMonth - daysElapsed) : cur.spent;
    var projectedSavings = incomeBase - projectedSpend;
    var savingsRate = cur.income > 0 ? ((cur.income - cur.spent) / cur.income) * 100 : null;

    var rest = 100 - targetRate;
    var needsTarget = Math.round(rest * 0.625);
    var targets = { needs: needsTarget, wants: rest - needsTarget, growth: targetRate };
    var buckets = {};
    ['needs', 'wants'].forEach(function (k) {
      var amt = 0;
      AI_BUCKETS[k].cats.forEach(function (c) { amt += cur.byCat[c] || 0; });
      buckets[k] = {
        label: lang === 'en' ? AI_BUCKETS[k].labelEN : AI_BUCKETS[k].labelVI,
        amount: amt,
        pct: incomeBase > 0 ? (amt / incomeBase) * 100 : null,
        target: targets[k]
      };
    });
    var growthPct = incomeBase > 0 ? _aiClamp(100 - buckets.needs.pct - buckets.wants.pct, 0, 100) : null;
    buckets.growth = {
      label: lang === 'en' ? AI_BUCKETS.growth.labelEN : AI_BUCKETS.growth.labelVI,
      amount: incomeBase > 0 ? Math.max(0, incomeBase - buckets.needs.amount - buckets.wants.amount) : 0,
      pct: growthPct,
      target: targets.growth
    };

    var budgets = _getBudgetLimits(ym.year, ym.month);
    var catIds = Object.keys(cur.byCat);
    var cats = catIds.map(function (id) {
      var amt = cur.byCat[id];
      var pv = prev.byCat[id] || 0;
      var limit = Number(budgets[id]) || 0;
      var budgetPct = limit > 0 ? (amt / limit) * 100 : null;
      return {
        id: id,
        name: _categoryDisplayName(id, 'expense'),
        amount: amt,
        share: cur.spent > 0 ? (amt / cur.spent) * 100 : 0,
        prev: pv,
        delta: pv > 0 ? ((amt - pv) / pv) * 100 : null,
        limit: limit,
        budgetPct: budgetPct,
        status: budgetPct === null ? 'none' : (budgetPct > 100 ? 'over' : (budgetPct >= 85 ? 'warn' : 'ok'))
      };
    }).sort(function (a, b) { return b.amount - a.amount; });

    var activeDebts = [];
    try { activeDebts = _getActiveDebts(); } catch (_) {}
    var debtList = activeDebts.map(function (d) {
      return {
        debtor: d.debtorName || '',
        amount: Number(d.amount) || 0,
        due: d.expectedReturnDate || '',
        overdue: _getDebtStatus(d) === 'overdue'
      };
    });

    var monthKey = ym.year + '-' + String(ym.month).padStart(2, '0');
    var dailyLimit = (_cashFlowMeta.dailyLimits && _cashFlowMeta.dailyLimits[monthKey]) || 500000;

    return {
      ym: ym, isCurrent: isCurrent, isFuture: isFuture,
      daysInMonth: daysInMonth, daysElapsed: daysElapsed, remainingDays: remainingDays,
      cur: cur, prev: prev,
      incomeBase: incomeBase, incomeIsEstimate: incomeIsEstimate,
      targetRate: targetRate, spendCap: spendCap, remaining: remaining,
      safePerDay: safePerDay, burn: burn,
      projectedSpend: projectedSpend, projectedSavings: projectedSavings,
      savingsRate: savingsRate,
      timePct: daysInMonth > 0 ? (daysElapsed / daysInMonth) * 100 : 0,
      usedPct: spendCap > 0 ? (cur.spent / spendCap) * 100 : 0,
      buckets: buckets, cats: cats,
      debts: { list: debtList, total: debtList.reduce(function (s, d) { return s + d.amount; }, 0), overdue: debtList.filter(function (d) { return d.overdue; }).length },
      balances: { cash: _calcCashBalance(), bank: _calcBankBalance(), savings: _cashFlowMeta.savingsBalance || 0, netWorth: _computeLiveNetWorth() },
      dailyLimit: dailyLimit
    };
  }

  // ── Cảnh báo / gợi ý bổ sung: đơn giản, ngưỡng thận trọng, chỉ hiện khi thật sự đáng chú ý ──
  function _aiExtraActions(p, A) {
    if (p.isFuture) return;
    var F = _formatVNFull;
    var en = _getCFLang() === 'en';
    function T(vi, e) { return en ? e : vi; }
    function add(level, title, body, key) { A.push({ level: level, title: title, body: body, prompt: key ? _getAIPrompt(key) : undefined }); }
    function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) : 0; }

    var inc = p.incomeBase;
    var spent = p.cur.spent;
    var txs = _getMonthTransactions(p.ym.year, p.ym.month);
    var exps = txs.filter(function (tx) { return tx.type !== 'income' && tx.category !== 'tiet-kiem' && tx.category !== 'cho-vay'; });
    var liquid = p.balances.cash + p.balances.bank;
    var housing = p.cur.byCat['nha-o'] || 0;
    var settled = !p.isCurrent || p.daysElapsed >= 10;   // tránh báo động oan đầu tháng khi lương chưa về

    // 1) Chi vượt thu nhập (thực tế) / dự báo vượt thu nhập
    if (p.cur.income > 0 && spent > p.cur.income && settled) {
      add('danger',
        T('Chi tiêu đã vượt thu nhập tháng này', 'Spending already exceeds this month’s income'),
        T('Đã chi ' + F(spent) + ' so với thu ' + F(p.cur.income) + ' — phần chênh đang lấy từ số dư hoặc tiết kiệm.', 'Spent ' + F(spent) + ' vs. income ' + F(p.cur.income) + ' — the gap is coming from your balance or savings.'),
        'overIncome');
    } else if (p.isCurrent && inc > 0 && p.daysElapsed >= 7 && p.projectedSpend > inc) {
      add('warn',
        T('Dự báo chi vượt cả thu nhập', 'Projected to spend more than you earn'),
        T('Với tốc độ hiện tại sẽ chi ≈ ' + F(p.projectedSpend) + ', cao hơn thu nhập ' + F(inc) + '.', 'At this pace you will spend ≈ ' + F(p.projectedSpend) + ', above your income of ' + F(inc) + '.'),
        'forecast');
    }

    // 2) Số dư không đủ đến cuối tháng / số dư âm
    if (liquid < 0) {
      add('warn',
        T('Số dư tiền mặt + ngân hàng đang âm', 'Cash + bank balance is negative'),
        T('Kiểm tra lại số dư đầu kỳ hoặc khoản thu còn thiếu chưa ghi.', 'Check your starting balances or any income you have not logged yet.'));
    } else if (p.isCurrent && p.daysElapsed >= 5 && p.burn > 0 && liquid > 0) {
      var runway = liquid / p.burn;
      if (runway < p.remainingDays && runway < 14) {
        var rd = Math.max(1, Math.floor(runway));
        add(runway < 5 ? 'danger' : 'warn',
          T('Số dư chỉ đủ khoảng ' + rd + ' ngày', 'Balance covers only ~' + rd + (rd === 1 ? ' day' : ' days')),
          T('Tiền mặt + ngân hàng ≈ ' + F(liquid) + ', chi trung bình ≈ ' + F(p.burn) + '/ngày, còn ' + p.remainingDays + ' ngày trong tháng.', 'Cash + bank ≈ ' + F(liquid) + ', spending ≈ ' + F(p.burn) + '/day, with ' + p.remainingDays + ' days left in the month.'),
          'runway');
      }
    }

    // 3) Chi tăng đột biến trong 7 ngày gần đây
    if (p.isCurrent && p.daysElapsed >= 12) {
      var from = p.daysElapsed - 6, rec = 0, old = 0;
      exps.forEach(function (tx) {
        if (tx.category === 'nha-o') return;
        if ((tx.day || 0) >= from) rec += Number(tx.amount) || 0; else old += Number(tx.amount) || 0;
      });
      var baseWeek = (from - 1) > 0 ? (old / (from - 1)) * 7 : 0;
      if (baseWeek > 0 && rec > baseWeek * 1.8 && rec >= (inc > 0 ? inc * 0.08 : 200000)) {
        add('warn',
          T('7 ngày gần đây chi cao gấp ' + (rec / baseWeek).toFixed(1) + ' lần bình thường', 'Last 7 days: spending ' + (rec / baseWeek).toFixed(1) + '× your usual'),
          T('≈ ' + F(rec) + ' so với mức trung bình tuần trước đó ≈ ' + F(baseWeek) + '.', '≈ ' + F(rec) + ' vs. a typical earlier week of ≈ ' + F(baseWeek) + '.'),
          'spike');
      }
    }

    // 4) Vượt hạn mức chi mỗi ngày (chỉ khi người dùng tự đặt hạn mức)
    var mk = p.ym.year + '-' + String(p.ym.month).padStart(2, '0');
    var userLimit = _cashFlowMeta.dailyLimits && Number(_cashFlowMeta.dailyLimits[mk]);
    if (userLimit > 0) {
      var byDay = {};
      exps.forEach(function (tx) { if (tx.category !== 'nha-o') byDay[tx.day] = (byDay[tx.day] || 0) + (Number(tx.amount) || 0); });
      var overDays = Object.keys(byDay).filter(function (d) { return byDay[d] > userLimit; }).length;
      if (overDays >= 3) {
        add('warn',
          T('Vượt hạn mức ngày ' + overDays + ' lần', 'Daily limit exceeded ' + overDays + ' times'),
          T('Hạn mức bạn đặt là ' + F(userLimit) + '/ngày. Thử giữ ngày chi nhiều nhất dưới mức này.', 'Your limit is ' + F(userLimit) + '/day. Try to keep your biggest days under it.'),
          'cut');
      }
    }

    // 5) Một khoản chi rất lớn (không tính nhà ở)
    if (inc > 0) {
      var big = null;
      exps.forEach(function (tx) { if (tx.category !== 'nha-o' && (!big || (Number(tx.amount) || 0) > (Number(big.amount) || 0))) big = tx; });
      if (big && Number(big.amount) >= inc * 0.25) {
        add(Number(big.amount) >= inc * 0.4 ? 'warn' : 'info',
          T('Có một khoản chi lớn: ' + _categoryDisplayName(big.category, 'expense'), 'One large expense: ' + _categoryDisplayName(big.category, 'expense')),
          T(F(big.amount) + ' (≈ ' + pct(big.amount, inc) + '% thu nhập). Cân đối lại các ngày còn lại cho khỏi hụt.', F(big.amount) + ' (≈ ' + pct(big.amount, inc) + '% of income). Rebalance the remaining days so you do not run short.'),
          'bigSpend');
      }
    }

    // 6) Nhà ở chiếm tỷ trọng cao
    if (inc > 0 && housing > inc * 0.4) {
      add(housing > inc * 0.5 ? 'warn' : 'info',
        T('Nhà ở chiếm ' + pct(housing, inc) + '% thu nhập', 'Housing takes ' + pct(housing, inc) + '% of income'),
        T('Thường nên ≤ 35–40%. Phần còn lại cho ăn uống, đi lại và tiết kiệm sẽ khá chật.', 'Usually ≤ 35–40% is recommended; little room is left for food, transport and savings.'),
        'housing');
    }

    // 7) Một hạng mục chiếm quá nửa chi tiêu (không tính nhà ở)
    var nonHousing = spent - housing;
    var topCat = p.cats.filter(function (c) { return c.id !== 'nha-o'; })[0];
    if (topCat && p.cur.count >= 8 && p.cats.length >= 3 && nonHousing > 0 && topCat.amount / nonHousing >= 0.55) {
      add('info',
        T('“' + topCat.name + '” chiếm ' + pct(topCat.amount, nonHousing) + '% chi tiêu', '“' + topCat.name + '” is ' + pct(topCat.amount, nonHousing) + '% of spending'),
        T('Đây là chỗ dễ tối ưu nhất: giảm 10% hạng mục này ≈ ' + F(topCat.amount * 0.1) + '.', 'Easiest place to save: cutting 10% here ≈ ' + F(topCat.amount * 0.1) + '.'),
        'cut');
    }

    // 8) Chi nhỏ lặt vặt cộng dồn
    var small = exps.filter(function (tx) { var a = Number(tx.amount) || 0; return a > 0 && a <= 50000; });
    var smallSum = small.reduce(function (t, tx) { return t + (Number(tx.amount) || 0); }, 0);
    if (small.length >= 20 && spent > 0 && smallSum >= spent * 0.2) {
      add('info',
        T('Chi nhỏ cộng lại ≈ ' + F(smallSum), 'Small purchases add up to ≈ ' + F(smallSum)),
        T(small.length + ' giao dịch ≤ 50.000 ₫ chiếm ' + pct(smallSum, spent) + '% tổng chi. Giảm tần suất sẽ thấy rõ hiệu quả.', small.length + ' purchases ≤ 50,000 ₫ make up ' + pct(smallSum, spent) + '% of spending. Fewer of them makes a visible difference.'),
        'small');
    }

    // 9) Thu nhập thấp hơn hẳn bình thường (người thu nhập không đều)
    var hist = [1, 2, 3].map(function (k) { var sh = _aiShiftMonth(p.ym, -k); return _aiMonthAgg(sh.year, sh.month).income; }).filter(function (v) { return v > 0; });
    var avgInc = hist.length >= 2 ? hist.reduce(function (a, b) { return a + b; }, 0) / hist.length : 0;
    if (avgInc > 0 && p.cur.income > 0 && p.cur.income < avgInc * 0.6 && (!p.isCurrent || p.daysElapsed >= 20)) {
      add('warn',
        T('Thu nhập thấp hơn trung bình ' + (100 - pct(p.cur.income, avgInc)) + '%', 'Income is ' + (100 - pct(p.cur.income, avgInc)) + '% below your average'),
        T('Thu ' + F(p.cur.income) + ' so với trung bình 3 tháng ' + F(avgInc) + '. Tháng thu thấp nên chi theo mức thu thấp nhất.', 'Income ' + F(p.cur.income) + ' vs. 3-month average ' + F(avgInc) + '. In lean months, plan around your lowest income.'),
        'income');
    }

    // 10) Quỹ dự phòng mỏng
    var reserve = liquid + (p.balances.savings || 0);
    var monthly = Math.max(p.prev.spent, spent);
    if (liquid >= 0 && reserve > 0 && monthly > 0 && reserve < monthly) {
      add('info',
        T('Quỹ dự phòng chưa đủ 1 tháng chi tiêu', 'Emergency fund is under 1 month of spending'),
        T('Số dư + tiết kiệm ≈ ' + F(reserve) + ', chi một tháng ≈ ' + F(monthly) + '. Nên hướng tới 3 tháng.', 'Balance + savings ≈ ' + F(reserve) + ' vs. ≈ ' + F(monthly) + ' spent per month. Aim for 3 months.'),
        'reserve');
    }

    // 11) Chưa để dành khoản nào / sắp hết tháng còn dư / để dành rất tốt
    if (p.isCurrent && p.daysElapsed >= 15 && p.cur.income > 0 && p.cur.saved <= 0 && p.savingsRate !== null && p.savingsRate < p.targetRate) {
      add('info',
        T('Chưa để dành khoản nào tháng này', 'Nothing saved yet this month'),
        T('Thử “trả cho mình trước”: chuyển ≈ ' + F(p.cur.income * p.targetRate / 100) + ' vào tiết kiệm ngay khi có thu nhập.', 'Try “pay yourself first”: move ≈ ' + F(p.cur.income * p.targetRate / 100) + ' into savings as soon as income arrives.'),
        'savings');
    }
    if (p.isCurrent && p.remainingDays <= 5 && p.remaining > 0 && inc > 0) {
      add('info',
        T('Sắp hết tháng, còn dư ' + F(p.remaining) + ' trong trần chi', 'Month almost over, ' + F(p.remaining) + ' left under cap'),
        T('Chuyển phần dư vào tiết kiệm hoặc mục tiêu thay vì để tiêu dần.', 'Move the leftover into savings or a goal instead of letting it get spent.'),
        'savings');
    }
    if (p.isCurrent && p.daysElapsed >= 20 && p.savingsRate !== null && p.savingsRate >= p.targetRate + 15) {
      add('ok',
        T('Để dành rất tốt: ' + p.savingsRate.toFixed(0) + '%', 'Great saving pace: ' + p.savingsRate.toFixed(0) + '%'),
        T('Vượt mục tiêu ' + p.targetRate + '%. Cân nhắc đặt thêm mục tiêu hoặc quỹ dự phòng cho phần dư.', 'Above your ' + p.targetRate + '% target. Consider a new goal or emergency fund for the surplus.'),
        'savings');
    }

    // 12) Nợ sắp đến hạn thu (trong 7 ngày)
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var dueSoon = p.debts.list.filter(function (d) {
      if (d.overdue || !d.due) return false;
      var dt = new Date(String(d.due) + 'T00:00:00');
      if (isNaN(dt.getTime())) return false;
      var diff = Math.round((dt - today) / 86400000);
      return diff >= 0 && diff <= 7;
    });
    if (dueSoon.length) {
      var dueSum = dueSoon.reduce(function (t, d) { return t + d.amount; }, 0);
      add('info',
        T(dueSoon.length + ' khoản nợ sắp đến hạn thu', dueSoon.length + ' loan(s) due within 7 days'),
        T('Tổng ≈ ' + F(dueSum) + '. Nhắc người mượn trước hạn để kịp dòng tiền.', 'Total ≈ ' + F(dueSum) + '. Remind the borrower ahead of time to protect your cash flow.'));
    }

    // 13) Nhóm “Chi phí khác” quá lớn
    var other = p.cats.filter(function (c) { return c.id === 'chi-phi-khac'; })[0];
    if (other && other.share >= 25 && p.cur.count >= 8) {
      add('info',
        T('“' + other.name + '” chiếm ' + Math.round(other.share) + '% chi tiêu', '“' + other.name + '” is ' + Math.round(other.share) + '% of spending'),
        T('Phân loại lại các khoản này để phân tích chính xác hơn.', 'Re-categorize these so the analysis is more accurate.'));
    }
  }

  function _aiBuildActions(p) {
    var A = [];
    var F = _formatVNFull;
    var en = _getCFLang() === 'en';

    if (!p || (p.cur.count === 0 && p.incomeBase <= 0)) {
      return [{
        level: 'info',
        title: en ? 'Not enough data to build a plan yet' : 'Chưa có dữ liệu để lập kế hoạch',
        body: en ? 'Add your income and a few expenses to unlock your daily spending cap and reminders.' : 'Hãy ghi lại thu nhập và vài khoản chi, mình sẽ tính trần chi và nhắc bạn mỗi ngày.'
      }];
    }

    if (p.incomeBase <= 0) {
      A.push({
        level: 'warn',
        title: en ? 'No income recorded yet' : 'Chưa ghi nhận thu nhập',
        body: en ? 'Add this month’s income to calculate your spending cap and savings target.' : 'Thêm thu nhập của tháng này để mình tính trần chi và mục tiêu tiết kiệm.'
      });
    } else if (p.isCurrent) {
      if (p.remaining < 0) {
        A.push({
          level: 'danger',
          title: en ? ('Exceeded spending cap by ' + F(-p.remaining)) : ('Đã vượt trần chi ' + F(-p.remaining)),
          body: en ? ('To keep your ' + p.targetRate + '% savings goal, pause non-essential spending for the remaining ' + p.remainingDays + ' days.') : ('Để giữ mục tiêu tiết kiệm ' + p.targetRate + '%, hãy tạm dừng các khoản "mong muốn" trong ' + p.remainingDays + ' ngày còn lại.'),
          prompt: _getAIPrompt('overCap')
        });
      } else if (p.projectedSpend > p.spendCap) {
        A.push({
          level: 'warn',
          title: en ? 'Spending faster than planned' : 'Đang chi nhanh hơn kế hoạch',
          body: en ? ('Burn rate (excl. housing) ≈ ' + F(p.burn) + '/day, projected ' + F(p.projectedSpend) + ' (cap ' + F(p.spendCap) + '). Stay under ' + F(p.safePerDay) + '/day.') : ('Tốc độ chi (không tính nhà ở) ≈ ' + F(p.burn) + '/ngày, dự báo chạm ' + F(p.projectedSpend) + ' (trần ' + F(p.spendCap) + '). Giữ dưới ' + F(p.safePerDay) + '/ngày để về đích.'),
          prompt: _getAIPrompt('forecast')
        });
      } else {
        A.push({
          level: 'ok',
          title: en ? 'On track with your plan' : 'Đang đi đúng kế hoạch',
          body: en ? (F(p.remaining) + ' left under cap — about ' + F(p.safePerDay) + '/day for the remaining ' + p.remainingDays + ' days.') : ('Còn ' + F(p.remaining) + ' trong trần chi — khoảng ' + F(p.safePerDay) + '/ngày cho ' + p.remainingDays + ' ngày còn lại.')
        });
      }
    } else if (p.savingsRate !== null) {
      if (p.savingsRate >= p.targetRate) {
        A.push({
          level: 'ok',
          title: en ? 'Savings target reached this month' : 'Tháng này đạt mục tiêu tiết kiệm',
          body: en ? ('Saved ' + p.savingsRate.toFixed(1) + '% vs. ' + p.targetRate + '% target.') : ('Tỷ lệ để dành ' + p.savingsRate.toFixed(1) + '% so với mục tiêu ' + p.targetRate + '%.')
        });
      } else {
        A.push({
          level: 'warn',
          title: en ? 'Below savings target' : 'Chưa đạt mục tiêu tiết kiệm',
          body: en ? ('Saved ' + p.savingsRate.toFixed(1) + '% vs. ' + p.targetRate + '% target.') : ('Tỷ lệ để dành ' + p.savingsRate.toFixed(1) + '% so với mục tiêu ' + p.targetRate + '%.'),
          prompt: _getAIPrompt('cut')
        });
      }
    }

    var w = p.buckets.wants;
    if (w.pct !== null && w.pct > w.target + 5) {
      var wantCats = p.cats.filter(function (c) { return AI_BUCKETS.wants.cats.indexOf(c.id) !== -1; });
      var big = wantCats[0];
      var tip = big ? (en ? (' Try trimming 15% of "' + big.name + '" ≈ ' + F(big.amount * 0.15) + '.') : (' Thử giảm 15% "' + big.name + '" ≈ ' + F(big.amount * 0.15) + '.')) : '';
      A.push({
        level: 'warn',
        title: en ? ('"Wants" bucket takes ' + w.pct.toFixed(0) + '% of income') : ('Nhóm "Mong muốn" chiếm ' + w.pct.toFixed(0) + '% thu nhập'),
        body: (en ? ('Recommended ≤ ' + w.target + '%.') : ('Mức khuyến nghị ≤ ' + w.target + '%.')) + tip,
        prompt: _getAIPrompt('cut')
      });
    }

    p.cats.filter(function (c) { return c.status === 'over'; }).slice(0, 2).forEach(function (c) {
      A.push({
        level: 'danger',
        title: en ? (c.name + ' exceeded budget by ' + Math.round(c.budgetPct - 100) + '%') : (c.name + ' vượt ngân sách ' + Math.round(c.budgetPct - 100) + '%'),
        body: en ? ('Spent ' + F(c.amount) + ' / limit ' + F(c.limit) + '.') : ('Đã chi ' + F(c.amount) + ' / hạn mức ' + F(c.limit) + '.'),
        prompt: en ? ('I exceeded my budget for ' + c.name + '. How should I adjust?') : ('Tôi đang chi vượt ngân sách cho hạng mục ' + c.name + '. Nên điều chỉnh thế nào?')
      });
    });

    p.cats.filter(function (c) { return c.delta !== null && c.delta >= 30 && c.share >= 8 && c.status !== 'over'; }).slice(0, 1).forEach(function (c) {
      A.push({
        level: 'warn',
        title: en ? (c.name + ' jumped ' + Math.round(c.delta) + '% vs. last month') : (c.name + ' tăng ' + Math.round(c.delta) + '% so với tháng trước'),
        body: en ? ('From ' + F(c.prev) + ' to ' + F(c.amount) + '.') : ('Từ ' + F(c.prev) + ' lên ' + F(c.amount) + '.'),
        prompt: en ? ('Why did my ' + c.name + ' spending spike compared to last month and how should I handle it?') : ('Vì sao hạng mục ' + c.name + ' của tôi tăng mạnh so với tháng trước và nên xử lý thế nào?')
      });
    });

    if (p.debts.total > 0) {
      A.push({
        level: p.debts.overdue > 0 ? 'warn' : 'info',
        title: p.debts.overdue > 0
          ? (en ? (p.debts.overdue + ' overdue debt(s) pending') : ('Có ' + p.debts.overdue + ' khoản nợ đã quá hạn'))
          : (en ? (F(p.debts.total) + ' in pending loans') : ('Còn ' + F(p.debts.total) + ' chưa thu hồi')),
        body: en ? ('Total lent out: ' + F(p.debts.total) + '. Collecting early boosts your liquid cash.') : ('Tổng đang cho mượn ' + F(p.debts.total) + '. Thu hồi sớm giúp tăng dòng tiền khả dụng.')
      });
    }

    if (p.balances.cash > 0 && p.balances.bank > 0 && p.balances.cash > p.balances.bank * 2) {
      A.push({
        level: 'info',
        title: en ? 'Cash balance is over 2x your bank balance' : 'Tiền mặt đang nhiều gấp đôi ngân hàng',
        body: en ? 'Consider depositing excess physical cash into your bank account for safety and tracking.' : 'Cân nhắc gửi bớt vào tài khoản để an toàn và dễ theo dõi.',
        prompt: _getAIPrompt('cash')
      });
    }

    // Mục tiêu tiết kiệm chậm tiến độ / quá hạn
    try {
      var _lag = _glActive().map(function (g) { return { g: g, m: _glMetrics(g) }; })
        .filter(function (x) { return x.m.status === 'overdue' || x.m.status === 'behind' || x.m.status === 'stalled'; })
        .sort(function (a, b) { return (a.m.status === 'overdue' ? 0 : 1) - (b.m.status === 'overdue' ? 0 : 1); })[0];
      if (_lag) {
        var _gm = _lag.m, _gn = _lag.g.name;
        A.push({
          level: _gm.status === 'overdue' ? 'danger' : 'warn',
          title: _gm.status === 'overdue'
            ? (en ? ('Goal “' + _gn + '” is overdue') : ('Mục tiêu “' + _gn + '” đã quá hạn'))
            : (en ? ('Goal “' + _gn + '” is falling behind') : ('Mục tiêu “' + _gn + '” đang chậm tiến độ')),
          body: _gm.needMonth !== null
            ? (en ? ('Needs about ' + F(_gm.needMonth) + '/month; current pace is ' + F(_gm.paceMonth) + '/month.') : ('Cần khoảng ' + F(_gm.needMonth) + '/tháng, hiện đang để dành ' + F(_gm.paceMonth) + '/tháng.'))
            : (en ? ('Still ' + F(_gm.remaining) + ' to go.') : ('Còn thiếu ' + F(_gm.remaining) + '.')),
          prompt: _getAIPrompt('goals')
        });
      }
    } catch (_) {}

    try { _aiExtraActions(p, A); } catch (err) { console.warn('[CashFlow AI] extra analysis skipped:', err); }

    var rank = { danger: 0, warn: 1, info: 2, ok: 3 };
    A.sort(function (a, b) { return rank[a.level] - rank[b.level]; });
    return A.slice(0, 6);
  }

  function _aiTone(level) { return 'is-' + level; }

  function _renderSpendingPlan() {
    var root = _qs('#cfx-plan');
    if (!root) return;

    var en = _getCFLang() === 'en';
    var ym = _currentMonth || _currentYearMonth();
    var periodEl = _qs('#cfx-ai-period');
    if (periodEl) {
      var mNames = _heatmapMonthNames(false);
      periodEl.textContent = mNames[ym.month - 1] + ' ' + ym.year;
    }

    var p = _computeSpendingPlan();
    if (!p || (p.cur.count === 0 && p.incomeBase <= 0)) {
      root.innerHTML =
        '<div class="cfx-empty-plan">' +
          '<div class="cfx-empty-plan__icon">' + AI_ICON.plan + '</div>' +
          '<strong>' + (en ? ('No data for ' + ym.month + '/' + ym.year + ' yet') : ('Chưa có dữ liệu cho tháng ' + ym.month + '/' + ym.year)) + '</strong>' +
          '<p>' + (en ? 'Record your income and a few expenses. Your spending plan will appear here automatically.' : 'Hãy ghi lại thu nhập và vài khoản chi. Kế hoạch chi tiêu sẽ tự động xuất hiện ở đây.') + '</p>' +
        '</div>';
      _generateAIInsight();
      return;
    }

    var F = _formatVNFull;
    var e = _escHtml;

    var heroTone = p.usedPct > 100 ? 'danger' : ((p.isCurrent && p.usedPct > p.timePct + 10) ? 'warn' : 'ok');
    var fillW = _aiClamp(p.usedPct, 0, 100).toFixed(1);
    var tickW = _aiClamp(p.timePct, 0, 100).toFixed(1);
    var segBtns = [10, 20, 30, 40].map(function (r) {
      return '<button type="button" class="cfx-seg__btn' + (r === p.targetRate ? ' is-active' : '') + '" data-rate="' + r + '" aria-pressed="' + (r === p.targetRate) + '">' + r + '%</button>';
    }).join('');

    var hero =
      '<div class="cfx-hero ' + _aiTone(heroTone) + '">' +
        '<div class="cfx-hero__top">' +
          '<div>' +
            '<div class="cfx-label">' + (en ? 'Spending cap to hit savings target' : 'Trần chi để đạt mục tiêu tiết kiệm') + '</div>' +
            '<div class="cfx-hero__value">' + (p.spendCap > 0 ? F(p.spendCap) : '—') + '</div>' +
            '<div class="cfx-hero__sub">' +
              (p.spendCap > 0
                ? (en
                    ? ('Spent <b>' + F(p.cur.spent) + '</b> · ' + (p.remaining >= 0 ? ('<b>' + F(p.remaining) + '</b> left') : ('exceeded by <b>' + F(-p.remaining) + '</b>')))
                    : ('Đã chi <b>' + F(p.cur.spent) + '</b> · ' + (p.remaining >= 0 ? ('còn <b>' + F(p.remaining) + '</b>') : ('vượt <b>' + F(-p.remaining) + '</b>'))))
                : (en ? 'Add income to calculate spending cap' : 'Thêm thu nhập để tính trần chi')) +
              (p.incomeIsEstimate ? (' · <span class="cfx-muted">' + (en ? 'estimated income (3-month avg)' : 'thu nhập ước tính (TB 3 tháng)') + '</span>') : '') +
            '</div>' +
          '</div>' +
          '<div class="cfx-seg" role="group" aria-label="' + (en ? 'Savings target' : 'Mục tiêu tiết kiệm') + '"><span class="cfx-seg__label">' + (en ? 'Savings target' : 'Mục tiêu tiết kiệm') + '</span>' + segBtns + '</div>' +
        '</div>' +
        '<div class="cfx-pace" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(_aiClamp(p.usedPct, 0, 100)) + '">' +
          '<div class="cfx-pace__fill" style="width:' + fillW + '%"></div>' +
          (p.isCurrent ? '<div class="cfx-pace__tick" style="left:' + tickW + '%" title="' + (en ? 'Month time elapsed' : 'Tiến độ thời gian của tháng') + '"></div>' : '') +
        '</div>' +
        '<div class="cfx-pace__legend"><span>' + (en ? ('Used ' + Math.round(p.usedPct) + '% of cap') : ('Đã dùng ' + Math.round(p.usedPct) + '% trần chi')) + '</span>' +
          (p.isCurrent
            ? ('<span>' + (en ? ('Day ' + p.daysElapsed + '/' + p.daysInMonth + ' (' + Math.round(p.timePct) + '% of month)') : ('Ngày ' + p.daysElapsed + '/' + p.daysInMonth + ' (' + Math.round(p.timePct) + '% tháng)')) + '</span>')
            : ('<span>' + (en ? 'Month ended' : 'Tháng đã kết thúc') + '</span>')) +
        '</div>' +
      '</div>';

    var overProj = p.incomeBase > 0 && p.projectedSpend > p.spendCap;
    var rateOk = p.savingsRate !== null && p.savingsRate >= p.targetRate;
    var kpis =
      '<div class="cfx-kpis">' +
        _aiKpi(
          en ? 'Safe daily spend' : 'Chi an toàn mỗi ngày',
          (p.isCurrent && p.incomeBase > 0) ? F(p.safePerDay) : '—',
          p.isCurrent
            ? (p.remaining >= 0
                ? (en ? (p.remainingDays + ' days left · daily limit ' + F(p.dailyLimit)) : ('Còn ' + p.remainingDays + ' ngày · hạn mức ngày ' + F(p.dailyLimit)))
                : (en ? 'Exceeded spending cap' : 'Đã vượt trần chi'))
            : (en ? 'Current month only' : 'Chỉ áp dụng tháng hiện tại'),
          (p.isCurrent && p.remaining < 0) ? 'danger' : 'ok'
        ) +
        _aiKpi(
          p.isCurrent ? (en ? 'Projected month-end spend' : 'Dự báo chi cuối tháng') : (en ? 'Total monthly spend' : 'Tổng chi trong tháng'),
          F(p.projectedSpend),
          p.incomeBase > 0 ? (en ? ('Cap ' + F(p.spendCap)) : ('Trần chi ' + F(p.spendCap))) : (en ? 'No income yet' : 'Chưa có thu nhập'),
          overProj ? 'warn' : 'ok'
        ) +
        _aiKpi(
          en ? 'Savings rate' : 'Tỷ lệ để dành',
          p.savingsRate !== null ? p.savingsRate.toFixed(1) + '%' : '—',
          en ? ('Target ' + p.targetRate + '%') : ('Mục tiêu ' + p.targetRate + '%'),
          p.savingsRate === null ? 'info' : (rateOk ? 'ok' : 'warn')
        ) +
        _aiKpi(
          p.isCurrent ? (en ? 'Projected savings' : 'Dự kiến để dành') : (en ? 'Net saved' : 'Đã để dành'),
          p.incomeBase > 0 ? F(p.projectedSavings) : '—',
          en ? ('Moved to savings: ' + F(p.cur.saved)) : ('Đã chuyển vào tiết kiệm ' + F(p.cur.saved)),
          p.projectedSavings < 0 ? 'danger' : 'ok'
        ) +
      '</div>';

    var allocRows = ['needs', 'wants', 'growth'].map(function (k) {
      var b = p.buckets[k];
      var pct = b.pct;
      var tone = 'info';
      if (pct !== null) {
        if (k === 'growth') tone = pct >= b.target ? 'ok' : (pct >= b.target * 0.6 ? 'warn' : 'danger');
        else tone = pct <= b.target + 3 ? 'ok' : (pct <= b.target + 10 ? 'warn' : 'danger');
      }
      return '<div class="cfx-alloc__row">' +
        '<div class="cfx-alloc__name">' + e(b.label) + '</div>' +
        '<div class="cfx-alloc__bar ' + _aiTone(tone) + '">' +
          '<i style="width:' + _aiClamp(pct || 0, 0, 100).toFixed(1) + '%"></i>' +
          '<b style="left:' + _aiClamp(b.target, 0, 100) + '%" title="' + (en ? 'Target ' : 'Mục tiêu ') + b.target + '%"></b>' +
        '</div>' +
        '<div class="cfx-alloc__val"><strong>' + (pct !== null ? pct.toFixed(0) + '%' : '—') + '</strong><span>/ ' + (k === 'growth' ? '≥' : '≤') + b.target + '%</span></div>' +
      '</div>';
    }).join('');

    var alloc =
      '<div class="cfx-card">' +
        '<div class="cfx-card__head"><h5>' + (en ? 'Income allocation' : 'Phân bổ thu nhập') + '</h5><span class="cfx-muted">' + (en ? 'Vertical marker = target' : 'Vạch đứng = mục tiêu') + '</span></div>' +
        allocRows +
      '</div>';

    var catRows = p.cats.slice(0, 6).map(function (c) {
      var barPct = c.budgetPct !== null ? _aiClamp(c.budgetPct, 0, 100) : _aiClamp(c.share, 0, 100);
      var tone = c.status === 'over' ? 'danger' : (c.status === 'warn' ? 'warn' : (c.status === 'ok' ? 'ok' : 'info'));
      var deltaHtml = '<span class="cfx-delta cfx-muted">' + (en ? 'new' : 'mới') + '</span>';
      if (c.delta !== null) {
        var up = c.delta > 0;
        deltaHtml = '<span class="cfx-delta ' + (Math.abs(c.delta) < 5 ? 'cfx-muted' : (up ? 'is-up' : 'is-down')) + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(Math.round(c.delta)) + '%</span>';
      }
      return '<div class="cfx-cat">' +
        '<div class="cfx-cat__name" title="' + e(c.name) + '">' + e(c.name) + '</div>' +
        '<div class="cfx-cat__bar ' + _aiTone(tone) + '"><i style="width:' + barPct.toFixed(1) + '%"></i></div>' +
        '<div class="cfx-cat__amt">' + F(c.amount) + (c.limit > 0 ? '<small>/ ' + F(c.limit) + '</small>' : '<small>' + Math.round(c.share) + (en ? '% of spend' : '% tổng chi') + '</small>') + '</div>' +
        deltaHtml +
      '</div>';
    }).join('');

    var cats =
      '<div class="cfx-card">' +
        '<div class="cfx-card__head"><h5>' + (en ? 'Top expense categories' : 'Hạng mục chi nhiều nhất') + '</h5><span class="cfx-muted">' + (en ? 'vs. last month' : 'So với tháng trước') + '</span></div>' +
        (catRows || ('<p class="cfx-muted">' + (en ? 'No expenses recorded this month.' : 'Chưa có khoản chi nào trong tháng.') + '</p>')) +
      '</div>';

    var actions = _aiBuildActions(p);
    var actionRows = actions.map(function (a) {
      return '<div class="cfx-action ' + _aiTone(a.level) + '">' +
        '<span class="cfx-action__icon">' + AI_ICON[a.level === 'ok' ? 'ok' : a.level] + '</span>' +
        '<div class="cfx-action__text"><strong>' + e(a.title) + '</strong><span>' + e(a.body) + '</span></div>' +
        (a.prompt ? '<button type="button" class="cfx-link" data-ai-prompt="' + e(a.prompt) + '">' + e(_t('aiAskBtn')) + '</button>' : '') +
      '</div>';
    }).join('');

    var actionsCard =
      '<div class="cfx-card cfx-card--wide">' +
        '<div class="cfx-card__head"><h5>' + (en ? 'Recommended actions' : 'Việc nên làm ngay') + '</h5><span class="cfx-muted">' + (en ? 'Auto-analysis' : 'Phân tích tự động') + '</span></div>' +
        actionRows +
      '</div>';

    var cta =
      '<div class="cfx-cta">' +
        '<button type="button" class="cfx-btn cfx-btn--primary" data-ai-prompt="' + e(_getAIPrompt('plan')) + '">' + AI_ICON.spark + '<span>' + (en ? 'Plan next month with AI' : 'Lập kế hoạch tháng sau với AI') + '</span></button>' +
        '<button type="button" class="cfx-btn" data-ai-prompt="' + e(_getAIPrompt('cut')) + '"><span>' + (en ? 'Find expenses to cut' : 'Tìm khoản nên cắt giảm') + '</span></button>' +
        '<button type="button" class="cfx-btn" data-ai-prompt="' + e(_getAIPrompt('forecast')) + '"><span>' + (en ? 'Month-end forecast' : 'Dự báo cuối tháng') + '</span></button>' +
      '</div>';

    root.innerHTML = hero + kpis + '<div class="cfx-grid">' + alloc + cats + '</div>' + actionsCard + cta;
    _generateAIInsight();
  }

  function _aiKpi(label, value, sub, tone) {
    return '<div class="cfx-kpi ' + _aiTone(tone) + '">' +
      '<div class="cfx-label">' + _escHtml(label) + '</div>' +
      '<div class="cfx-kpi__value">' + _escHtml(value) + '</div>' +
      '<div class="cfx-kpi__sub">' + _escHtml(sub) + '</div>' +
    '</div>';
  }

  function _showAIInsight(message, level) {
    var banner = _qs('#cf-ai-insight-banner');
    var msgEl = _qs('#cf-ai-insight-message');
    if (!banner || !msgEl) return;
    level = level || 'info';
    msgEl.textContent = message;
    banner.dataset.level = level;
    var icon = _qs('#cf-ai-insight-icon');
    if (icon) icon.innerHTML = AI_ICON[level] || AI_ICON.info;
    banner.style.display = 'flex';
  }

  function _hideAIInsight() {
    var banner = _qs('#cf-ai-insight-banner');
    if (banner) banner.style.display = 'none';
  }

  function _generateAIInsight() {
    var en = _getCFLang() === 'en';
    var p = _computeSpendingPlan();
    if (!p || (p.cur.count === 0 && p.incomeBase <= 0)) {
      _showAIInsight(
        en ? 'No data for this month yet. Log a few transactions to generate your spending plan.' : 'Chưa có dữ liệu tháng này. Ghi vài khoản thu chi để mình lập kế hoạch cho bạn.',
        'info'
      );
      return;
    }
    var top = _aiBuildActions(p)[0];
    if (top) _showAIInsight(top.title + '. ' + top.body, top.level);
  }

  function _getAIKey(provider) {
    var storageKey = provider === 'gemini' ? 'gemini_api_key' : 'nvidia_api_key';
    try { return localStorage.getItem(storageKey); } catch (_) { return null; }
  }

  function _getFinancialContext() {
    var ym = _currentMonth || _currentYearMonth();
    var plan = _computeSpendingPlan();
    var balances = {
      netWorth: _computeLiveNetWorth(),
      savings: _cashFlowMeta.savingsBalance || 0,
      cashBalance: _calcCashBalance(),
      bankBalance: _calcBankBalance()
    };

    if (!_data || !_data.transactions || _data.transactions.length === 0 || !plan) {
      return JSON.stringify({ month: ym.month + '/' + ym.year, message: 'No transaction data yet.', balances: balances });
    }

    var monthTxs = _getMonthTransactions(ym.year, ym.month);
    var txs = (monthTxs.length > 0 ? monthTxs : _getAllTransactionsSorted().slice(0, 100)).slice()
      .sort(function (a, b) { return (b.day || 0) - (a.day || 0); })
      .slice(0, 80);

    var categoryTotals = { income: {}, expense: {} };
    monthTxs.forEach(function (tx) {
      var type = tx.type === 'income' ? 'income' : 'expense';
      var name = _categoryDisplayName(tx.category, tx.type);
      categoryTotals[type][name] = (categoryTotals[type][name] || 0) + (tx.amount || 0);
    });

    var budgets = {};
    var _bgLimits = _getBudgetLimits(ym.year, ym.month);
    Object.keys(_bgLimits).forEach(function (id) {
      budgets[_categoryDisplayName(id, 'expense')] = _bgLimits[id];
    });

    var prevByCat = {};
    Object.keys(plan.prev.byCat).forEach(function (id) { prevByCat[_categoryDisplayName(id, 'expense')] = plan.prev.byCat[id]; });

    var R = Math.round;
    return JSON.stringify({
      month: ym.month + '/' + ym.year,
      currency: 'VND',
      plan: {
        incomeThisMonth: R(plan.cur.income),
        incomeUsedForPlanning: R(plan.incomeBase),
        incomeIsEstimateFromLast3Months: plan.incomeIsEstimate,
        spentThisMonth: R(plan.cur.spent),
        movedToSavingsThisMonth: R(plan.cur.saved),
        savingsRatePct: plan.savingsRate === null ? null : +plan.savingsRate.toFixed(1),
        targetSavingsRatePct: plan.targetRate,
        spendCap: R(plan.spendCap),
        remainingUnderCap: R(plan.remaining),
        daysInMonth: plan.daysInMonth,
        remainingDays: plan.remainingDays,
        burnRatePerDay: R(plan.burn),
        projectedMonthEndSpend: R(plan.projectedSpend),
        projectedMonthEndSaving: R(plan.projectedSavings),
        safeToSpendPerDay: R(plan.safePerDay),
        dailyLimitSetByUser: plan.dailyLimit,
        allocationPctOfIncome: {
          needs:            { actual: plan.buckets.needs.pct === null ? null : +plan.buckets.needs.pct.toFixed(1), target: plan.buckets.needs.target },
          wants:            { actual: plan.buckets.wants.pct === null ? null : +plan.buckets.wants.pct.toFixed(1), target: plan.buckets.wants.target },
          savingsAndGrowth: { actual: plan.buckets.growth.pct === null ? null : +plan.buckets.growth.pct.toFixed(1), target: plan.buckets.growth.target }
        }
      },
      categoryTotals: categoryTotals,
      categoryBudgets: budgets,
      previousMonth: { income: R(plan.prev.income), spent: R(plan.prev.spent), spentByCategory: prevByCat },
      debtsToCollect: plan.debts.list.map(function (d) { return { debtor: d.debtor, amount: d.amount, dueDate: d.due, overdue: d.overdue }; }),
      savingsGoals: _glAIContext(),
      balances: balances,
      transactions: txs.map(function (tx) {
        return {
          d: _formatDate(tx.day, tx.month, tx.year),
          c: _categoryDisplayName(tx.category, tx.type),
          a: tx.amount,
          t: tx.type === 'expense' ? '-' : '+',
          n: tx.desc || '',
          s: tx.source || 'bank'
        };
      })
    });
  }

  function _aiSystemInstruction() {
    if (_getCFLang() === 'en') {
      return 'You are a sharp, practical Personal Financial Advisor. Always respond in English.\n\n' +
        'DATA RULES\n' +
        '1. Use ONLY the numbers provided in the FINANCIAL DATA JSON block. Do NOT invent or recalculate aggregate totals: use the exact pre-computed values in plan, categoryTotals, previousMonth, and balances. Simple illustrative estimates (e.g. trimming 15% of a category) are allowed if marked with (≈).\n' +
        '2. Format currency in VND (e.g. 1.250.000 ₫). Never fabricate transactions, categories, or balances.\n' +
        '3. plan.targetSavingsRatePct is the user’s chosen savings target; plan.spendCap is the spending cap to reach that target.\n' +
        '4. savingsGoals lists the user’s savings goals. Use the pre-computed neededPerMonth, currentPacePerMonth, status and projectedFinishDate as-is; when advising on saving, prioritise goals whose status is behind, stalled or overdue.\n\n' +
        'RESPONSE STYLE\n' +
        '- Lead with a 1-sentence conclusion, followed by concise bullet points with concrete VND amounts and actionable steps.\n' +
        '- When asked for a spending plan or next month’s budget: provide (1) Current status in 2–3 lines; (2) A Markdown table with columns Category | This Month | Proposed | Notes (total proposed ≤ plan.spendCap); (3) 3 spending rules; (4) A 7-day action checklist.\n' +
        '- Keep tone respectful, grounded, and non-judgmental. Use **bold** for key figures.';
    }

    return 'Bạn là "Quân sư tài chính cá nhân" của Thiếu gia: cố vấn lập kế hoạch chi tiêu thực chiến, thẳng thắn, tinh gọn. ' +
      'Luôn xưng hô với người dùng là "Thiếu gia" và trả lời bằng tiếng Việt.\n\n' +
      'NGUYÊN TẮC SỐ LIỆU\n' +
      '1. Chỉ dùng số liệu trong khối DỮ LIỆU. KHÔNG tự cộng/trừ để tạo ra con số tổng hợp mới: dùng đúng giá trị có sẵn trong plan, categoryTotals, previousMonth, balances. Phép tính đơn giản để minh hoạ (ví dụ giảm 15% một hạng mục) được phép nhưng phải ghi rõ là ước tính (≈).\n' +
      '2. Định dạng tiền kiểu Việt Nam: 1.250.000 ₫. Không bịa giao dịch, hạng mục hay số dư không có trong dữ liệu; thiếu dữ liệu thì nói rõ.\n' +
      '3. plan.targetSavingsRatePct là mục tiêu tiết kiệm người dùng đã chọn; plan.spendCap là trần chi để đạt mục tiêu đó. Mọi kế hoạch ngân sách phải nằm trong spendCap.\n' +
      '4. Giao dịch có trường s: "cash" (tiền mặt) hoặc "bank" (ngân hàng). Chỉ phân tích riêng hai nguồn này khi liên quan.\n' +
      '5. savingsGoals là các mục tiêu tiết kiệm của người dùng: dùng nguyên neededPerMonth, currentPacePerMonth, status, projectedFinishDate đã tính sẵn; khi tư vấn tiết kiệm hãy ưu tiên mục tiêu có status behind, stalled hoặc overdue.\n\n' +
      'CÁCH TRẢ LỜI\n' +
      '- Mở đầu bằng kết luận 1 câu. Sau đó là các ý chính dạng gạch đầu dòng; mỗi ý có con số cụ thể và hành động cụ thể (làm gì, bao nhiêu, khi nào).\n' +
      '- Yêu cầu lập kế hoạch chi tiêu/ngân sách/tháng sau: trả lời theo cấu trúc (1) Hiện trạng 2–3 dòng; (2) Bảng markdown ngân sách đề xuất với các cột Hạng mục | Tháng này | Đề xuất | Ghi chú, tổng đề xuất không vượt plan.spendCap; (3) 3 quy tắc chi tiêu; (4) Việc cần làm trong 7 ngày tới.\n' +
      '- Giọng văn tôn trọng, không phán xét. Dùng **in đậm** cho con số then chốt.';
  }

  function _aiBuildHistory() {
    var h = _aiState.conversationHistory.slice(0, -1).slice(-AI_HISTORY_TURNS);
    var out = [];
    h.forEach(function (m) {
      var role = m.role === 'user' ? 'user' : 'assistant';
      var text = String(m.content || '').slice(0, 1500);
      if (!text) return;
      if (out.length && out[out.length - 1].role === role) out[out.length - 1].text += '\n' + text;
      else out.push({ role: role, text: text });
    });
    while (out.length && out[0].role !== 'user') out.shift();
    return out;
  }

  function _aiBuildRequest(userQuery) {
    var system = _aiSystemInstruction();
    var context = _getFinancialContext();
    var history = _aiBuildHistory();
    var transcript = history.map(function (m) { return (m.role === 'user' ? 'USER: ' : 'ASSISTANT: ') + m.text; }).join('\n');
    var flat = system + '\n\n=== FINANCIAL DATA (JSON) ===\n' + context +
      (transcript ? '\n\n=== PREVIOUS CONVERSATION ===\n' + transcript : '') +
      '\n\n=== USER QUESTION ===\n' + userQuery;
    return { system: system, context: context, history: history, user: userQuery, flat: flat };
  }

  var _AI_RETRY_STATUS = [429, 500, 502, 503];          // thử lại cùng model
  var _AI_FALLBACK_STATUS = [404, 429, 500, 502, 503];  // đổi sang model dự phòng
  var _aiPreviewText = '', _aiPreviewRaf = 0;   // xem trước câu trả lời khi đang stream

  async function _resilientFetch(url, options, config) {
    options = options || {};
    config = config || {};
    var timeout = config.timeout || 120000;
    var maxRetries = config.maxRetries === undefined ? 2 : config.maxRetries;
    var retryDelay = config.retryDelay || 1000;
    var externalSignal = config.signal || null;

    var lastError;
    for (var attempt = 0; attempt <= maxRetries; attempt++) {
      var controller = new AbortController();
      var timeoutId = setTimeout(function () { controller.abort(); }, timeout);
      var signal = controller.signal;
      if (externalSignal) {
        signal = (typeof AbortSignal.any === 'function') ? AbortSignal.any([controller.signal, externalSignal]) : externalSignal;
      }
      try {
        var response = await fetch(url, Object.assign({}, options, { signal: signal, keepalive: false }));
        clearTimeout(timeoutId);
        // Server quá tải / lỗi tạm thời: chờ rồi thử lại (504 bỏ qua vì đã chờ rất lâu)
        if (attempt < maxRetries && _AI_RETRY_STATUS.indexOf(response.status) !== -1) {
          await new Promise(function (r) { setTimeout(r, retryDelay * (attempt + 1) + Math.floor(Math.random() * 400)); });
          continue;
        }
        return response;
      } catch (err) {
        clearTimeout(timeoutId);
        lastError = err;
        if (err.name === 'AbortError' || err.name === 'TypeError') throw err;
        if (attempt < maxRetries) await new Promise(function (r) { setTimeout(r, retryDelay * (attempt + 1)); });
      }
    }
    throw lastError;
  }

  // ── Tiện ích dùng chung cho Gemini / Nvidia (stream + timeout) ──
  function _aiStripThink(t) { return String(t || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim(); }

  function _aiSleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // Bộ hẹn giờ: arm(ms) = nếu quá ms mà không có tiến triển thì huỷ request; nối thêm signal "dừng" của người dùng
  function _aiTimer(signal) {
    var ctrl = new AbortController(), t = null, state = { timedOut: false };
    if (signal) {
      if (signal.aborted) ctrl.abort();
      else signal.addEventListener('abort', function () { ctrl.abort(); }, { once: true });
    }
    return {
      signal: ctrl.signal,
      state: state,
      arm: function (ms) { clearTimeout(t); t = setTimeout(function () { state.timedOut = true; ctrl.abort(); }, ms); },
      clear: function () { clearTimeout(t); }
    };
  }

  function _aiTimeoutError() {
    var e = new Error(_getCFLang() === 'en' ? 'AI service did not respond in time.' : 'Dịch vụ AI không phản hồi kịp.');
    e.name = 'TimeoutError';
    return e;
  }

  // Đọc luồng SSE: gọi onPayload(chuỗi JSON) cho từng dòng "data:"; trả true để dừng sớm
  async function _aiReadSSE(response, tm, onPayload, idleMs) {
    var reader = response.body.getReader();
    var decoder = new TextDecoder();
    var buf = '', stop = false;

    function feed(line) {
      line = line.trim();
      if (line.indexOf('data:') !== 0) return false;
      return onPayload(line.slice(5).trim()) === true;
    }

    while (!stop) {
      tm.arm(idleMs); // quá idleMs không nhận thêm dữ liệu nào -> coi như treo
      var chunk = await reader.read();
      if (chunk.done) break;
      buf += decoder.decode(chunk.value, { stream: true });
      var lines = buf.split('\n');
      buf = lines.pop();
      for (var i = 0; i < lines.length; i++) {
        if (feed(lines[i])) { stop = true; break; }
      }
    }
    if (stop) { try { reader.cancel(); } catch (_) {} }
    else if (buf.trim()) feed(buf);
  }

  async function _callGeminiAPI(req, apiKey, signal, onProgress) {
    var en = _getCFLang() === 'en';
    var noReply = en ? 'No response from AI.' : 'Không có phản hồi từ AI.';
    var contents = req.history.concat([{ role: 'user', text: req.user }]).map(function (m) {
      return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] };
    });
    var body = JSON.stringify({
      systemInstruction: { parts: [{ text: req.system + '\n\n=== FINANCIAL DATA (JSON) ===\n' + req.context }] },
      contents: contents,
      generationConfig: { maxOutputTokens: 2048, temperature: 0.6, thinkingConfig: { thinkingLevel: 'low' } }
    });

    var tm = _aiTimer(signal);
    try {
      // Model chính quá tải -> thử lại 1 lần -> đổi sang model dự phòng
      var response, order = _aiGeminiOrder(), mi;
      for (mi = 0; mi < order.length; mi++) {
        for (var attempt = 0; attempt < 2; attempt++) {
          tm.arm(30000); // chờ Gemini bắt đầu trả lời
          response = await fetch(
            'https://generativelanguage.googleapis.com/v1beta/models/' + order[mi] + ':streamGenerateContent?alt=sse&key=' + encodeURIComponent(apiKey),
            { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, signal: tm.signal }
          );
          if (attempt === 1 || _AI_RETRY_STATUS.indexOf(response.status) === -1) break;
          await _aiSleep(1500 + Math.floor(Math.random() * 400));
        }
        if (response.ok || _AI_FALLBACK_STATUS.indexOf(response.status) === -1) break;
      }

      if (response.ok) _aiState.usedGeminiModel = order[Math.min(mi, order.length - 1)];
      if (!response.ok) {
        var error = await response.json().catch(function () { return {}; });
        throw new Error('Gemini API error: ' + response.status + ' - ' + ((error.error && error.error.message) || response.statusText));
      }

      var text = '', blockReason = null;
      await _aiReadSSE(response, tm, function (payload) {
        var j = null;
        try { j = JSON.parse(payload); } catch (_) { return false; }
        if (j && j.error) throw new Error('Gemini API error: ' + (j.error.status || '') + ' - ' + (j.error.message || ''));
        if (j && j.promptFeedback && j.promptFeedback.blockReason) blockReason = j.promptFeedback.blockReason;
        var cand = j && j.candidates && j.candidates[0];
        var parts = cand && cand.content && cand.content.parts;
        if (parts) parts.forEach(function (p) { if (p.text && !p.thought) text += p.text; });
        if (onProgress && text) onProgress(text);
        return false;
      }, 45000);

      if (!text && blockReason) {
        throw new Error(en ? ('Request blocked by safety filter (' + blockReason + ').') : ('Yêu cầu bị chặn bởi bộ lọc an toàn (' + blockReason + ').'));
      }
      return text || noReply;
    } catch (err) {
      if (tm.state.timedOut) throw _aiTimeoutError();
      throw err;
    } finally {
      tm.clear();
    }
  }

  // Proxy ask-nvidia trả về luồng SSE (stream); vẫn đọc được bản proxy cũ trả JSON thường
  async function _callNvidiaAPI(req, apiKey, signal, onProgress) {
    var en = _getCFLang() === 'en';
    var noReply = en ? 'No response from AI.' : 'Không có phản hồi từ AI.';
    var tm = _aiTimer(signal);
    try {
      var response;
      for (var attempt = 0; attempt < 2; attempt++) {
        tm.arm(35000); // chờ proxy bắt đầu trả lời
        response = await fetch('https://personal-hub-rose-xi.vercel.app/api/ask-nvidia', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: apiKey, systemPrompt: req.flat }),
          signal: tm.signal
        });
        if (attempt === 1 || _AI_RETRY_STATUS.indexOf(response.status) === -1) break;
        await _aiSleep(2000);
      }

      if (!response.ok) {
        var error = await response.json().catch(function () { return {}; });
        throw new Error('Nvidia API error: ' + response.status + ' - ' + (error.error || error.message || response.statusText));
      }

      if ((response.headers.get('content-type') || '').indexOf('text/event-stream') === -1) {
        var data = await response.json();
        var plain = data.response || (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content);
        return _aiStripThink(plain) || noReply;
      }

      var text = '';
      await _aiReadSSE(response, tm, function (payload) {
        if (payload === '[DONE]') return true;
        var j = null;
        try { j = JSON.parse(payload); } catch (_) { return false; }
        if (j && j.error) throw new Error('Nvidia API error: ' + (j.error.message || j.error));
        var delta = j && j.choices && j.choices[0] && j.choices[0].delta;
        if (delta && typeof delta.content === 'string') text += delta.content; // bỏ qua reasoning_content
        if (onProgress && text) onProgress(_aiStripThink(text));
        return false;
      }, 45000);
      return _aiStripThink(text) || noReply;
    } catch (err) {
      if (tm.state.timedOut) throw _aiTimeoutError();
      throw err;
    } finally {
      tm.clear();
    }
  }

  function _aiStreamPreview(text) {
    _aiPreviewText = text;
    if (_aiPreviewRaf) return;
    _aiPreviewRaf = requestAnimationFrame(function () {
      _aiPreviewRaf = 0;
      if (!_aiPreviewText) return;
      var out = _qs('#hub-cf-ai-output');
      var bubble = out && out.querySelector('[data-loading] .cfx-msg__bubble');
      if (!bubble) return;
      if (_aiState._loadingTimer) { clearInterval(_aiState._loadingTimer); _aiState._loadingTimer = null; }
      bubble.classList.remove('cfx-typing');
      bubble.classList.add('cfx-md');
      bubble.innerHTML = _aiMarkdown(_aiPreviewText);
      out.scrollTop = out.scrollHeight;
    });
  }

  function _aiFriendlyError(err) {
    var en = _getCFLang() === 'en';
    var msg = String((err && err.message) || err || '');
    if (err && err.name === 'TimeoutError') {
      return en ? 'The AI service did not respond in time. Please try again or switch models.' : 'Dịch vụ AI không phản hồi kịp. Hãy thử lại hoặc đổi mô hình.';
    }
    if (/401|403|API key|api_key|permission|unauthor/i.test(msg)) {
      return en ? 'Invalid or expired API key. Open Settings (key icon) to check your key.' : 'API key không hợp lệ hoặc đã hết hạn. Mở Cài đặt (biểu tượng chìa khoá) để kiểm tra lại.';
    }
    if (/503|overload|UNAVAILABLE|high demand/i.test(msg)) {
      return en ? 'The AI service is overloaded right now. Please try again in a moment or switch models.' : 'Dịch vụ AI đang quá tải. Hãy thử lại sau ít giây hoặc đổi mô hình.';
    }
    if (/429|quota|rate/i.test(msg)) {
      return en ? 'AI rate limit reached. Please try again in a few minutes or switch models.' : 'Đã chạm giới hạn truy cập của dịch vụ AI. Hãy thử lại sau ít phút hoặc đổi mô hình.';
    }
    if (/Failed to fetch|NetworkError|TypeError/i.test(msg)) {
      return en ? 'Could not connect to the AI service. Please check your internet connection.' : 'Không kết nối được tới dịch vụ AI. Kiểm tra mạng rồi thử lại.';
    }
    if (err && err.name === 'AbortError') {
      return en ? 'Request timed out. Please try again.' : 'Yêu cầu quá thời gian chờ. Hãy thử lại.';
    }
    return msg || (en ? 'An unexpected error occurred.' : 'Đã xảy ra lỗi không xác định.');
  }

  function _aiInline(s) {
    return s
      .replace(/(-?\d[\d.,]*\s?(?:₫|VND|VNĐ|vnđ|đ(?![a-zà-ỹ])))/g, '<span class="cfx-num">$1</span>')
      .replace(/(\d+(?:[.,]\d+)?\s?%)/g, '<span class="cfx-num">$1</span>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
  }

  function _aiMarkdown(raw) {
    var lines = _escHtml(String(raw || '')).replace(/\r/g, '').split('\n');
    var html = '';
    var i = 0;
    var para = [];
    var listType = null;

    function flushPara() { if (para.length) { html += '<p>' + para.join('<br>') + '</p>'; para = []; } }
    function closeList() { if (listType) { html += '</' + listType + '>'; listType = null; } }
    function isTableSep(l) { return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l || ''); }
    function cells(l) { return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); }

    while (i < lines.length) {
      var line = lines[i];
      var m;

      if (!line.trim()) { flushPara(); closeList(); i++; continue; }

      if (/^\s*\|.*\|\s*$/.test(line) && isTableSep(lines[i + 1])) {
        flushPara(); closeList();
        var head = cells(line);
        i += 2;
        var rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
        html += '<div class="cfx-table-wrap"><table><thead><tr>' + head.map(function (c) { return '<th>' + _aiInline(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + _aiInline(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table></div>';
        continue;
      }

      if ((m = line.match(/^\s{0,3}(#{1,4})\s+(.*)$/))) { flushPara(); closeList(); html += '<div class="cfx-md-h cfx-md-h--' + m[1].length + '">' + _aiInline(m[2]) + '</div>'; i++; continue; }
      if (/^\s*([-*_])\1{2,}\s*$/.test(line)) { flushPara(); closeList(); html += '<hr>'; i++; continue; }
      if ((m = line.match(/^\s*&gt;\s?(.*)$/))) { flushPara(); closeList(); html += '<blockquote>' + _aiInline(m[1]) + '</blockquote>'; i++; continue; }

      if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) {
        flushPara();
        if (listType !== 'ul') { closeList(); html += '<ul>'; listType = 'ul'; }
        html += '<li>' + _aiInline(m[1]) + '</li>'; i++; continue;
      }
      if ((m = line.match(/^\s*(\d+)[.)]\s+(.*)$/))) {
        flushPara();
        if (listType !== 'ol') { closeList(); html += '<ol>'; listType = 'ol'; }
        html += '<li>' + _aiInline(m[2]) + '</li>'; i++; continue;
      }

      closeList();
      para.push(_aiInline(line.trim()));
      i++;
    }
    flushPara(); closeList();
    return html;
  }

  function _buildAIChipsHTML() {
    var lang = _getCFLang();
    var list = AI_CHIPS_I18N[lang] || AI_CHIPS_I18N.vi;
    return list.map(function (c) {
      return '<button type="button" class="cf-ai-chip cfx-chip" data-ai-prompt="' + _escHtml(_getAIPrompt(c[1])) + '">' + _escHtml(c[0]) + '</button>';
    }).join('');
  }

  function _renderAIQuickChips() {
    var wrap = _qs('#cfx-chips');
    if (wrap) wrap.innerHTML = _buildAIChipsHTML();
  }

  // ============================================================
  //   AI CONVERSATIONS — Lịch sử & quản lý cuộc hội thoại
  //   • Lưu nhiều cuộc trò chuyện (localStorage: hub_cf_ai_convs_v1)
  //   • Chuyển đổi, đổi tên, ghim, xóa, xuất .md, tìm kiếm
  //   • _aiState.conversationHistory luôn = tin nhắn của cuộc đang mở,
  //     nên toàn bộ luồng gửi / tạo lại / render cũ vẫn chạy nguyên.
  // ============================================================

  var CV_KEY = 'hub_cf_ai_convs_v1';
  var CV_MAX_CONVS = 40;
  var CV_MAX_MSGS = 100;
  var CV_ICON = {
    history: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/></svg>',
    edit:    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    pin:     '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 3h6l-1 6 4 4v2H6v-2l4-4z"/></svg>',
    download:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>',
    trash:   '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    check:   '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    close:   '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    search:  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    chat:    '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.5 7.2L3 21l1.8-6A8 8 0 1 1 21 12z"/></svg>'
  };

  var _cv = {
    loaded: false, activeId: null, items: [],
    open: false, q: '', editId: null, barEdit: false,
    confirmId: null, confirmAll: false, sig: '', _confirmTimer: null
  };

  var CV_I18N = {
    vi: {
      hist: 'Lịch sử', histTitle: 'Lịch sử trò chuyện', search: 'Tìm theo tiêu đề hoặc nội dung…',
      emptyAll: 'Chưa có cuộc trò chuyện nào', emptyAllSub: 'Hỏi AI một câu, cuộc trò chuyện sẽ tự được lưu ở đây.',
      emptyQ: 'Không tìm thấy kết quả', newChat: 'Cuộc trò chuyện mới', untitled: 'Cuộc trò chuyện mới',
      clearAll: 'Xóa tất cả', clearAllSure: 'Bấm lần nữa để xóa hết',
      pinned: 'Đã ghim', today: 'Hôm nay', yesterday: 'Hôm qua', week: '7 ngày qua', older: 'Cũ hơn', results: 'Kết quả',
      msgs: function (n) { return n + ' tin'; },
      rename: 'Đổi tên', pin: 'Ghim', unpin: 'Bỏ ghim', exportMd: 'Xuất file .md', del: 'Xóa',
      delSure: 'Xóa cuộc trò chuyện này?', delYes: 'Xóa', cancel: 'Hủy', save: 'Lưu', close: 'Đóng',
      renameHint: 'Đặt tên cuộc trò chuyện', you: 'Bạn',
      tNew: 'Đã bắt đầu cuộc trò chuyện mới', tRenamed: 'Đã đổi tên', tDeleted: 'Đã xóa cuộc trò chuyện',
      tAllDeleted: 'Đã xóa toàn bộ lịch sử', tExported: 'Đã xuất file', tPinned: 'Đã ghim', tUnpinned: 'Đã bỏ ghim'
    },
    en: {
      hist: 'History', histTitle: 'Conversation history', search: 'Search by title or content…',
      emptyAll: 'No conversations yet', emptyAllSub: 'Ask the AI something and the chat will be saved here automatically.',
      emptyQ: 'No results found', newChat: 'New conversation', untitled: 'New conversation',
      clearAll: 'Delete all', clearAllSure: 'Tap again to delete everything',
      pinned: 'Pinned', today: 'Today', yesterday: 'Yesterday', week: 'Previous 7 days', older: 'Older', results: 'Results',
      msgs: function (n) { return n + (n === 1 ? ' message' : ' messages'); },
      rename: 'Rename', pin: 'Pin', unpin: 'Unpin', exportMd: 'Export .md', del: 'Delete',
      delSure: 'Delete this conversation?', delYes: 'Delete', cancel: 'Cancel', save: 'Save', close: 'Close',
      renameHint: 'Name this conversation', you: 'You',
      tNew: 'Started a new conversation', tRenamed: 'Renamed', tDeleted: 'Conversation deleted',
      tAllDeleted: 'All history deleted', tExported: 'File exported', tPinned: 'Pinned', tUnpinned: 'Unpinned'
    }
  };
  function _cvT(k, n) {
    var d = CV_I18N[_getCFLang() === 'en' ? 'en' : 'vi'];
    var v = d[k];
    return typeof v === 'function' ? v(n) : (v == null ? k : v);
  }

  function _cvNorm(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  }
  function _cvNewId() { return 'cv_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function _cvCopyMsg(m) { return { role: m.role === 'user' ? 'user' : 'assistant', content: String(m.content == null ? '' : m.content), timestamp: m.timestamp || Date.now() }; }
  function _cvGet(id) {
    if (!id) return null;
    for (var i = 0; i < _cv.items.length; i++) if (_cv.items[i].id === id) return _cv.items[i];
    return null;
  }
  function _cvAutoTitle(msgs) {
    for (var i = 0; i < msgs.length; i++) {
      if (msgs[i].role === 'user') {
        var t = String(msgs[i].content).replace(/\s+/g, ' ').trim();
        if (t) return t.length > 48 ? t.slice(0, 47).trim() + '…' : t;
      }
    }
    return _cvT('untitled');
  }

  function _cvLoad() {
    _cv.items = []; _cv.activeId = null;
    try {
      var s = JSON.parse(localStorage.getItem(CV_KEY) || 'null');
      if (s && Array.isArray(s.items)) {
        _cv.items = s.items.filter(function (c) { return c && typeof c.id === 'string' && Array.isArray(c.messages); }).map(function (c) {
          return {
            id: c.id, title: String(c.title || ''), customTitle: !!c.customTitle, pinned: !!c.pinned,
            createdAt: c.createdAt || Date.now(), updatedAt: c.updatedAt || c.createdAt || Date.now(),
            messages: c.messages.map(_cvCopyMsg)
          };
        });
        _cv.activeId = s.activeId || null;
      }
    } catch (_) {}
    _cv.loaded = true;
  }

  function _cvEvict() {
    var c = _cv.items.filter(function (x) { return !x.pinned && x.id !== _cv.activeId; })
      .sort(function (a, b) { return a.updatedAt - b.updatedAt; })[0];
    if (!c) return false;
    _cv.items = _cv.items.filter(function (x) { return x !== c; });
    return true;
  }

  function _cvPersist() {
    for (var i = 0; i < 25; i++) {
      try {
        localStorage.setItem(CV_KEY, JSON.stringify({ v: 1, activeId: _cv.activeId, items: _cv.items }));
        return true;
      } catch (e) { if (!_cvEvict()) return false; }   // đầy bộ nhớ → bỏ bớt cuộc cũ nhất chưa ghim
    }
    return false;
  }

  function _cvSig() {
    var h = _aiState.conversationHistory || [];
    var last = h.length ? h[h.length - 1] : null;
    return (_cv.activeId || '-') + '|' + h.length + '|' + (last ? (last.timestamp || 0) + ':' + String(last.content).length : 0);
  }

  function _cvInit() {
    _cvLoad();
    var active = _cvGet(_cv.activeId);
    if (active) {
      _aiState.conversationHistory = active.messages.map(_cvCopyMsg);
    } else {
      _cv.activeId = null;
      if ((_aiState.conversationHistory || []).length) _cvSyncActive(true);   // chuyển lịch sử cũ thành 1 cuộc trò chuyện
    }
    _cv.sig = _cvSig();
  }

  function _cvSyncActive(force) {
    if (!_cv.loaded) return;
    var h = _aiState.conversationHistory || [];
    if (!force && _cvSig() === _cv.sig) return;
    var conv = _cvGet(_cv.activeId);
    if (!conv) {
      if (!h.length) { _cv.sig = _cvSig(); return; }
      conv = { id: _cvNewId(), title: '', customTitle: false, pinned: false, createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
      _cv.items.unshift(conv);
      _cv.activeId = conv.id;
    }
    conv.messages = h.slice(-CV_MAX_MSGS).map(_cvCopyMsg);
    if (!conv.customTitle && !conv.title) conv.title = _cvAutoTitle(conv.messages);
    var last = h[h.length - 1];
    if (last) conv.updatedAt = last.timestamp || Date.now();
    while (_cv.items.length > CV_MAX_CONVS) { if (!_cvEvict()) break; }
    _cvPersist();
    _cv.sig = _cvSig();
    _cvRenderAll();
  }

  // ── Thao tác ──
  function _cvStopLoading() {
    if (_aiState.isLoading) { _aiState.userAborted = true; _abortAIRequest(); }
  }

  function _cvNew() {
    _cvStopLoading();
    _cv.activeId = null; _cv.open = false; _cv.barEdit = false; _cv.editId = null;
    _aiState.conversationHistory = [];
    _aiState.currentResponse = '';
    _aiState.lastError = null;
    _saveAIState();
    _cvPersist();
    _cv.sig = _cvSig();
    _renderChatHistory();
    _showToast(_cvT('tNew'));
  }

  function _cvSwitch(id) {
    var conv = _cvGet(id);
    if (!conv) return;
    _cvStopLoading();
    _cv.activeId = id; _cv.open = false; _cv.editId = null; _cv.barEdit = false;
    _aiState.conversationHistory = conv.messages.map(_cvCopyMsg);
    _aiState.currentResponse = '';
    _aiState.lastError = null;
    _cv.sig = '';
    _saveAIState();
    _cvPersist();
    _renderChatHistory();
    _switchAITab('chat');
  }

  function _cvRename(id, raw) {
    var conv = _cvGet(id);
    if (!conv) return;
    var v = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (v) { conv.title = v; conv.customTitle = true; }
    else { conv.customTitle = false; conv.title = _cvAutoTitle(conv.messages); }
    _cvPersist();
    _showToast(_cvT('tRenamed'));
  }

  function _cvTogglePin(id) {
    var conv = _cvGet(id);
    if (!conv) return;
    conv.pinned = !conv.pinned;
    _cvPersist();
    _showToast(_cvT(conv.pinned ? 'tPinned' : 'tUnpinned'));
  }

  function _cvDelete(id) {
    var conv = _cvGet(id);
    if (!conv) return;
    var wasActive = id === _cv.activeId;
    _cv.items = _cv.items.filter(function (c) { return c.id !== id; });
    _cv.confirmId = null;
    if (wasActive) {
      _cvStopLoading();
      _cv.activeId = null;
      _aiState.conversationHistory = [];
      _aiState.currentResponse = '';
      _saveAIState();
    }
    _cvPersist();
    _cv.sig = _cvSig();
    if (wasActive) _renderChatHistory();
    _showToast(_cvT('tDeleted'));
  }

  function _cvDeleteAll() {
    _cvStopLoading();
    _cv.items = []; _cv.activeId = null; _cv.confirmAll = false; _cv.confirmId = null; _cv.editId = null; _cv.q = '';
    _aiState.conversationHistory = [];
    _aiState.currentResponse = '';
    _saveAIState();
    _cvPersist();
    _cv.sig = _cvSig();
    _renderChatHistory();
    _showToast(_cvT('tAllDeleted'));
  }

  function _cvExport(id) {
    var conv = _cvGet(id);
    if (!conv) return;
    var fmt = function (ts) { try { return new Date(ts).toLocaleString(_getCFLang() === 'en' ? 'en-US' : 'vi-VN'); } catch (_) { return ''; } };
    var lines = ['# ' + (conv.title || _cvT('untitled')), '', '_' + fmt(conv.createdAt) + '_', ''];
    conv.messages.forEach(function (m) {
      lines.push('**' + (m.role === 'user' ? _cvT('you') : 'Advisor') + '** · ' + fmt(m.timestamp), '', m.content, '', '---', '');
    });
    var slug = _cvNorm(conv.title || 'chat').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'chat';
    try {
      var blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'ai-' + slug + '.md';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      _showToast(_cvT('tExported'));
    } catch (_) {}
  }

  // ── Giao diện ──
  function _cvWhen(ts) {
    var d = new Date(ts), n = new Date();
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    if (d.toDateString() === n.toDateString()) return p(d.getHours()) + ':' + p(d.getMinutes());
    var s = p(d.getDate()) + '/' + p(d.getMonth() + 1);
    return d.getFullYear() === n.getFullYear() ? s : s + '/' + d.getFullYear();
  }

  function _cvBarHTML() {
    return '<div class="cfx-convbar" id="cfx-convbar"></div>';
  }

  function _cvPanelHTML() {
    return '<div class="cfx-hist" id="cfx-hist" role="dialog" aria-label="' + _escHtml(_cvT('histTitle')) + '" hidden>' +
      '<div class="cfx-hist__head">' +
        '<strong>' + _escHtml(_cvT('histTitle')) + '</strong>' +
        '<span class="cfx-hist__count" id="cfx-hist-count"></span>' +
        '<button type="button" class="cfx-hist__x" data-cv="close" aria-label="' + _escHtml(_cvT('close')) + '">' + CV_ICON.close + '</button>' +
      '</div>' +
      '<label class="cfx-hist__search">' + CV_ICON.search +
        '<input type="search" id="cfx-hist-q" autocomplete="off" placeholder="' + _escHtml(_cvT('search')) + '" aria-label="' + _escHtml(_cvT('search')) + '">' +
      '</label>' +
      '<div class="cfx-hist__list" id="cfx-hist-list"></div>' +
      '<div class="cfx-hist__foot">' +
        '<button type="button" class="cfx-hist__btn cfx-hist__btn--primary" data-cv="new">' + AI_ICON.plus + '<span>' + _escHtml(_cvT('newChat')) + '</span></button>' +
        '<button type="button" class="cfx-hist__btn cfx-hist__btn--danger" id="cfx-hist-clear" data-cv="clear-all">' + CV_ICON.trash + '<span>' + _escHtml(_cvT('clearAll')) + '</span></button>' +
      '</div>' +
    '</div>';
  }

  function _cvRenderBar() {
    var bar = _qs('#cfx-convbar');
    if (!bar) return;
    var conv = _cvGet(_cv.activeId);
    var count = _cv.items.length;
    var title = conv ? (conv.title || _cvT('untitled')) : _cvT('untitled');
    var html = '<button type="button" class="cfx-convbar__hist" data-cv="toggle" aria-expanded="' + (_cv.open ? 'true' : 'false') + '" title="' + _escHtml(_cvT('histTitle')) + '">' +
      CV_ICON.history + '<span>' + _escHtml(_cvT('hist')) + '</span>' + (count ? '<b>' + count + '</b>' : '') + '</button>';
    if (_cv.barEdit && conv) {
      html += '<div class="cfx-convbar__title is-editing">' +
        '<input type="text" class="cfx-convbar__input" id="cfx-bar-input" maxlength="60" value="' + _escHtml(conv.title) + '" aria-label="' + _escHtml(_cvT('renameHint')) + '">' +
        '<button type="button" class="cfx-convbar__btn is-ok" data-cv="bar-save" aria-label="' + _escHtml(_cvT('save')) + '">' + CV_ICON.check + '</button>' +
        '<button type="button" class="cfx-convbar__btn" data-cv="bar-cancel" aria-label="' + _escHtml(_cvT('cancel')) + '">' + CV_ICON.close + '</button>' +
      '</div>';
    } else {
      html += '<div class="cfx-convbar__title"><span class="cfx-convbar__name' + (conv ? '' : ' is-placeholder') + '">' + _escHtml(title) + '</span>' +
        (conv ? '<button type="button" class="cfx-convbar__btn" data-cv="bar-rename" title="' + _escHtml(_cvT('rename')) + '" aria-label="' + _escHtml(_cvT('rename')) + '">' + CV_ICON.edit + '</button>' : '') +
      '</div>';
    }
    html += '<button type="button" class="cfx-convbar__btn cfx-convbar__new" data-cv="new" title="' + _escHtml(_cvT('newChat')) + '" aria-label="' + _escHtml(_cvT('newChat')) + '">' + AI_ICON.plus + '</button>';
    bar.innerHTML = html;
    if (_cv.barEdit) {
      var inp = _qs('#cfx-bar-input');
      if (inp) { inp.focus(); inp.select(); }
    }
  }

  function _cvItemHTML(c) {
    var active = c.id === _cv.activeId;
    var last = c.messages.length ? c.messages[c.messages.length - 1] : null;
    var snip = last ? String(last.content).replace(/[#*_`>\-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) : '';
    var meta = _cvWhen(c.updatedAt) + ' · ' + _cvT('msgs', c.messages.length);
    var html = '<div class="cfx-conv' + (active ? ' is-active' : '') + (c.pinned ? ' is-pinned' : '') + '" data-id="' + c.id + '">';

    if (_cv.confirmId === c.id) {
      return html + '<div class="cfx-conv__confirm"><span>' + _escHtml(_cvT('delSure')) + '</span>' +
        '<button type="button" class="cfx-conv__yes" data-cv="delete-yes">' + _escHtml(_cvT('delYes')) + '</button>' +
        '<button type="button" class="cfx-conv__no" data-cv="delete-no">' + _escHtml(_cvT('cancel')) + '</button></div></div>';
    }
    if (_cv.editId === c.id) {
      return html + '<div class="cfx-conv__editrow">' +
        '<input type="text" class="cfx-conv__edit" maxlength="60" value="' + _escHtml(c.title) + '" aria-label="' + _escHtml(_cvT('renameHint')) + '">' +
        '<button type="button" class="cfx-conv__ic is-ok" data-cv="edit-save" aria-label="' + _escHtml(_cvT('save')) + '">' + CV_ICON.check + '</button>' +
        '<button type="button" class="cfx-conv__ic" data-cv="edit-cancel" aria-label="' + _escHtml(_cvT('cancel')) + '">' + CV_ICON.close + '</button></div></div>';
    }
    html += '<button type="button" class="cfx-conv__main" data-cv="open">' +
        '<span class="cfx-conv__title">' + (c.pinned ? '<i class="cfx-conv__pinmark" aria-hidden="true">' + CV_ICON.pin + '</i>' : '') + '<span>' + _escHtml(c.title || _cvT('untitled')) + '</span></span>' +
        '<span class="cfx-conv__meta">' + _escHtml(meta) + '</span>' +
        (snip ? '<span class="cfx-conv__snip">' + _escHtml(snip) + '</span>' : '') +
      '</button>' +
      '<div class="cfx-conv__acts">' +
        '<button type="button" class="cfx-conv__ic' + (c.pinned ? ' is-on' : '') + '" data-cv="pin" title="' + _escHtml(_cvT(c.pinned ? 'unpin' : 'pin')) + '" aria-label="' + _escHtml(_cvT(c.pinned ? 'unpin' : 'pin')) + '">' + CV_ICON.pin + '</button>' +
        '<button type="button" class="cfx-conv__ic" data-cv="rename" title="' + _escHtml(_cvT('rename')) + '" aria-label="' + _escHtml(_cvT('rename')) + '">' + CV_ICON.edit + '</button>' +
        '<button type="button" class="cfx-conv__ic" data-cv="export" title="' + _escHtml(_cvT('exportMd')) + '" aria-label="' + _escHtml(_cvT('exportMd')) + '">' + CV_ICON.download + '</button>' +
        '<button type="button" class="cfx-conv__ic is-danger" data-cv="delete" title="' + _escHtml(_cvT('del')) + '" aria-label="' + _escHtml(_cvT('del')) + '">' + CV_ICON.trash + '</button>' +
      '</div></div>';
    return html;
  }

  function _cvRenderList() {
    var list = _qs('#cfx-hist-list');
    if (!list) return;
    var q = _cvNorm(_cv.q.trim());
    var items = _cv.items.slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    if (q) {
      items = items.filter(function (c) {
        if (_cvNorm(c.title).indexOf(q) !== -1) return true;
        return c.messages.some(function (m) { return _cvNorm(m.content).indexOf(q) !== -1; });
      });
    }
    var html = '';
    if (!items.length) {
      html = '<div class="cfx-hist__empty">' + CV_ICON.chat + '<strong>' + _escHtml(_cvT(q ? 'emptyQ' : 'emptyAll')) + '</strong>' +
        (q ? '' : '<span>' + _escHtml(_cvT('emptyAllSub')) + '</span>') + '</div>';
    } else if (q) {
      html = '<div class="cfx-hist__group"><div class="cfx-hist__label">' + _escHtml(_cvT('results')) + ' · ' + items.length + '</div>' + items.map(_cvItemHTML).join('') + '</div>';
    } else {
      var start = new Date(); start.setHours(0, 0, 0, 0);
      var t0 = start.getTime(), DAY = 86400000;
      var groups = [
        ['pinned', items.filter(function (c) { return c.pinned; })],
        ['today', items.filter(function (c) { return !c.pinned && c.updatedAt >= t0; })],
        ['yesterday', items.filter(function (c) { return !c.pinned && c.updatedAt < t0 && c.updatedAt >= t0 - DAY; })],
        ['week', items.filter(function (c) { return !c.pinned && c.updatedAt < t0 - DAY && c.updatedAt >= t0 - 7 * DAY; })],
        ['older', items.filter(function (c) { return !c.pinned && c.updatedAt < t0 - 7 * DAY; })]
      ];
      groups.forEach(function (g) {
        if (!g[1].length) return;
        html += '<div class="cfx-hist__group"><div class="cfx-hist__label">' + _escHtml(_cvT(g[0])) + '</div>' + g[1].map(_cvItemHTML).join('') + '</div>';
      });
    }
    list.innerHTML = html;

    var cnt = _qs('#cfx-hist-count');
    if (cnt) cnt.textContent = _cv.items.length ? String(_cv.items.length) : '';
    var clr = _qs('#cfx-hist-clear');
    if (clr) {
      clr.disabled = !_cv.items.length;
      clr.classList.toggle('is-confirm', _cv.confirmAll);
      var sp = clr.querySelector('span');
      if (sp) sp.textContent = _cvT(_cv.confirmAll ? 'clearAllSure' : 'clearAll');
    }
    if (_cv.editId) {
      var ed = list.querySelector('.cfx-conv__edit');
      if (ed) { ed.focus(); ed.select(); }
    }
  }

  function _cvRenderPanel() {
    var p = _qs('#cfx-hist');
    if (!p) return;
    p.hidden = !_cv.open;
    if (_cv.open) _cvRenderList();
  }

  function _cvRenderAll() { _cvRenderBar(); _cvRenderPanel(); }

  function _cvClearConfirm() {
    _cv.confirmId = null; _cv.confirmAll = false;
    if (_cv._confirmTimer) { clearTimeout(_cv._confirmTimer); _cv._confirmTimer = null; }
  }
  function _cvArmConfirmTimeout() {
    if (_cv._confirmTimer) clearTimeout(_cv._confirmTimer);
    _cv._confirmTimer = setTimeout(function () { _cv.confirmId = null; _cv.confirmAll = false; _cvRenderList(); }, 4500);
  }

  function _cvBindEvents(root) {
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-cv]');
      if (!el || !root.contains(el)) return;
      var act = el.getAttribute('data-cv');
      var row = el.closest('.cfx-conv');
      var id = row ? row.getAttribute('data-id') : null;

      if (act === 'toggle') {
        _cv.open = !_cv.open; _cv.q = ''; _cv.editId = null; _cvClearConfirm();
        _cvRenderBar(); _cvRenderPanel();
        var q = _qs('#cfx-hist-q'); if (q) q.value = '';
        if (_cv.open && window.matchMedia && matchMedia('(hover: hover)').matches && q) q.focus();
      }
      else if (act === 'close') { _cv.open = false; _cvClearConfirm(); _cvRenderAll(); }
      else if (act === 'new') { _cvNew(); }
      else if (act === 'open') { _cvSwitch(id); }
      else if (act === 'pin') { _cvTogglePin(id); _cvRenderList(); }
      else if (act === 'rename') { _cvClearConfirm(); _cv.editId = id; _cvRenderList(); }
      else if (act === 'edit-save') {
        var inp = row && row.querySelector('.cfx-conv__edit');
        _cvRename(id, inp ? inp.value : ''); _cv.editId = null; _cvRenderAll();
      }
      else if (act === 'edit-cancel') { _cv.editId = null; _cvRenderList(); }
      else if (act === 'export') { _cvExport(id); }
      else if (act === 'delete') { _cv.editId = null; _cv.confirmAll = false; _cv.confirmId = id; _cvRenderList(); _cvArmConfirmTimeout(); }
      else if (act === 'delete-no') { _cvClearConfirm(); _cvRenderList(); }
      else if (act === 'delete-yes') { _cvClearConfirm(); _cvDelete(id); _cvRenderAll(); }
      else if (act === 'clear-all') {
        if (!_cv.items.length) return;
        if (_cv.confirmAll) { _cvClearConfirm(); _cvDeleteAll(); _cvRenderAll(); }
        else { _cv.confirmId = null; _cv.confirmAll = true; _cvRenderList(); _cvArmConfirmTimeout(); }
      }
      else if (act === 'bar-rename') { if (_cvGet(_cv.activeId)) { _cv.barEdit = true; _cvRenderBar(); } }
      else if (act === 'bar-save') {
        var bi = _qs('#cfx-bar-input');
        _cvRename(_cv.activeId, bi ? bi.value : ''); _cv.barEdit = false; _cvRenderAll();
      }
      else if (act === 'bar-cancel') { _cv.barEdit = false; _cvRenderBar(); }
    });

    root.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t.classList && t.classList.contains('cfx-conv__edit')) {
        var row = t.closest('.cfx-conv');
        if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); _cvRename(row.getAttribute('data-id'), t.value); _cv.editId = null; _cvRenderAll(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); _cv.editId = null; _cvRenderList(); }
        return;
      }
      if (t.id === 'cfx-bar-input') {
        if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); _cvRename(_cv.activeId, t.value); _cv.barEdit = false; _cvRenderAll(); }
        else if (e.key === 'Escape') { e.preventDefault(); _cv.barEdit = false; _cvRenderBar(); }
        return;
      }
      if (e.key === 'Escape' && _cv.open) { e.preventDefault(); _cv.open = false; _cvClearConfirm(); _cvRenderAll(); }
    });

    root.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'cfx-hist-q') { _cv.q = e.target.value; _cvRenderList(); }
    });
  }

  function _aiShellHTML() {
    return '' +
    '<section class="cfx-ai" id="cfx-ai" aria-label="' + _escHtml(_t('aiHeaderTitle')) + '">' +
      '<header class="cfx-ai__head">' +
        '<div class="cfx-ai__brand">' +
          '<div class="cfx-ai__logo">' + AI_ICON.spark + '</div>' +
          '<div class="cfx-ai__titles">' +
            '<h4 data-i18n="aiHeaderTitle">' + _t('aiHeaderTitle') + '</h4>' +
            '<p><span class="cfx-ai__dot" id="cfx-ai-dot"></span><span id="cfx-ai-status" data-i18n="aiStatusReady">' + _t('aiStatusReady') + '</span><span class="cfx-sep">·</span><span id="cfx-ai-period"></span></p>' +
          '</div>' +
        '</div>' +
        '<div class="cfx-ai__tools">' +
          '<select id="cf-ai-provider" class="cfx-select" aria-label="AI">' +
            '<option value="gemini">Gemini</option>' +
            '<option value="nvidia">Nvidia Nemotron 3 Ultra</option>' +
          '</select>' +
          '<select id="cf-ai-gemini-model" class="cfx-select cfx-select--model" aria-label="' + _escHtml(_getCFLang() === 'en' ? 'Gemini model' : 'Mô hình Gemini') + '">' +
            _GEMINI_MODEL_OPTIONS.map(function (m) { return '<option value="' + m.id + '">' + _escHtml(m.label) + '</option>'; }).join('') +
          '</select>' +
          '<button type="button" id="cfx-ai-new" class="cfx-iconbtn" title="' + _escHtml(_t('aiNewChat')) + '" aria-label="' + _escHtml(_t('aiNewChat')) + '">' + AI_ICON.plus + '</button>' +
          '<button type="button" id="cf-ai-settings-btn" class="cfx-iconbtn" title="' + _escHtml(_t('aiSettingsTitle')) + '" aria-label="' + _escHtml(_t('aiSettingsTitle')) + '">' + AI_ICON.key + '</button>' +
        '</div>' +
      '</header>' +

      '<div class="cfx-insight" id="cf-ai-insight-banner" data-level="info" role="status">' +
        '<span class="cfx-insight__icon" id="cf-ai-insight-icon">' + AI_ICON.info + '</span>' +
        '<div class="cfx-insight__text"><span class="cfx-insight__tag" data-i18n="aiInsightTag">' + _t('aiInsightTag') + '</span><span id="cf-ai-insight-message">' + _t('aiInsightAnalyzing') + '</span></div>' +
      '</div>' +

      '<div class="cfx-tabs" role="tablist">' +
        '<button type="button" role="tab" class="cfx-tab" data-tab="plan" id="cfx-tab-plan" aria-controls="cfx-panel-plan">' + AI_ICON.plan + '<span data-i18n="aiTabPlan">' + _t('aiTabPlan') + '</span></button>' +
        '<button type="button" role="tab" class="cfx-tab" data-tab="chat" id="cfx-tab-chat" aria-controls="cfx-panel-chat">' + AI_ICON.chat + '<span data-i18n="aiTabChat">' + _t('aiTabChat') + '</span></button>' +
      '</div>' +

      '<div class="cfx-panel" id="cfx-panel-plan" role="tabpanel" aria-labelledby="cfx-tab-plan">' +
        '<div class="cfx-plan" id="cfx-plan"></div>' +
      '</div>' +

      '<div class="cfx-panel cfx-chat" id="cfx-panel-chat" role="tabpanel" aria-labelledby="cfx-tab-chat" hidden>' +
        _cvBarHTML() +
        '<div class="cfx-chat__scroll" id="hub-cf-ai-output" aria-live="polite"></div>' +
        '<div class="cfx-chat__composer">' +
          '<div class="cfx-chips" id="cfx-chips">' + _buildAIChipsHTML() + '</div>' +
          '<div class="cfx-input">' +
            '<textarea id="cf-ai-prompt" class="cfx-input__field" rows="1" maxlength="1500" autocomplete="off" data-i18n-placeholder="aiChatPlaceholder" placeholder="' + _escHtml(_t('aiChatPlaceholder')) + '" aria-label="' + _escHtml(_t('aiChatPlaceholder')) + '"></textarea>' +
            '<button type="button" id="cf-ai-ask-btn" class="cfx-send" title="' + _escHtml(_t('aiBtnSend')) + '" aria-label="' + _escHtml(_t('aiBtnSend')) + '">' + AI_ICON.send + '</button>' +
          '</div>' +
        '</div>' +
        _cvPanelHTML() +
      '</div>' +
    '</section>';
  }

  // ─────────────────────────────────────────────────────────────
  //  Chat UI
  // ─────────────────────────────────────────────────────────────

  var AI_ADDRESS = 'Thiếu gia';   // cách AI xưng hô trong lời chào (tiếng Việt)

  function _aiStatusSteps() {
    return _getCFLang() === 'en'
      ? ['Reading your transactions…', 'Checking against your budget…', 'Drafting recommendations…']
      : ['Đọc dữ liệu giao dịch…', 'Đối chiếu với ngân sách…', 'Soạn khuyến nghị…'];
  }

  function _aiEmptyStateHTML() {
    var en = _getCFLang() === 'en';
    var ym = _currentMonth || _currentYearMonth();
    var tiles = (en ? [
      ['Plan next month', 'Category budgets + a first-week checklist', 'plan'],
      ['Where to cut?', 'Specific amounts for each category to trim', 'cut'],
      ['Month-end forecast', 'How much you will spend and save', 'forecast'],
      ['Savings goals', 'Are you on track for each goal?', 'goals']
    ] : [
      ['Lập kế hoạch tháng sau', 'Ngân sách từng hạng mục + việc cần làm tuần đầu', 'plan'],
      ['Cắt giảm ở đâu?', 'Số tiền cụ thể cho từng khoản nên giảm', 'cut'],
      ['Dự báo cuối tháng', 'Chi bao nhiêu, để dành được bao nhiêu', 'forecast'],
      ['Mục tiêu tiết kiệm', 'Từng mục tiêu có kịp hạn không?', 'goals']
    ]).map(function (t) {
      return '<button type="button" class="cfx-tile" data-ai-prompt="' + _escHtml(_getAIPrompt(t[2])) + '"><strong>' + _escHtml(t[0]) + '</strong><span>' + _escHtml(t[1]) + '</span></button>';
    }).join('');

    return '<div class="cfx-empty">' +
      '<div class="cfx-empty__logo">' + AI_ICON.spark + '</div>' +
      '<h5>' + (en ? 'Hello' : 'Xin chào ' + _escHtml(AI_ADDRESS)) + '</h5>' +
      '<p>' + (en
        ? 'I have read your data for ' + ym.month + '/' + ym.year + '. Ask anything, or pick a suggestion:'
        : 'Mình đã đọc dữ liệu tháng ' + ym.month + '/' + ym.year + ' của bạn. Hỏi gì cũng được, hoặc chọn một gợi ý:') + '</p>' +
      '<div class="cfx-tiles">' + tiles + '</div>' +
    '</div>';
  }

  function _appendAIChatBubble(text, sender, opts) {
    var out = _qs('#hub-cf-ai-output');
    if (!out) return null;
    opts = opts || {};
    var isUser = sender === 'user';
    var empty = out.querySelector('.cfx-empty');
    if (empty) empty.remove();

    if (!isUser) { // chỉ tin AI mới nhất giữ nút "Tạo lại"
      Array.prototype.forEach.call(out.querySelectorAll('[data-act="regen"]'), function (b) { b.remove(); });
    }

    var content = isUser ? '<p>' + _escHtml(text).replace(/\n/g, '<br>') + '</p>' : _aiMarkdown(text);
    var actions = '';
    if (!isUser && !opts.noActions) {
      actions = '<div class="cfx-msg__actions">' +
        '<button type="button" data-act="copy">' + AI_ICON.copy + '<span>Sao chép</span></button>' +
        (opts.isError ? '' : '<button type="button" data-act="regen">' + AI_ICON.refresh + '<span>Tạo lại</span></button>') +
      '</div>';
    }
    if (opts.isError) {
      actions = '<div class="cfx-msg__actions"><button type="button" data-act="regen">' + AI_ICON.refresh + '<span>Thử lại</span></button></div>';
    }

    var html =
      '<div class="cfx-msg ' + (isUser ? 'cfx-msg--user' : 'cfx-msg--ai') + (opts.isError ? ' cfx-msg--error' : '') + '">' +
        '<div class="cfx-msg__avatar">' + (isUser ? AI_ICON.user : AI_ICON.spark) + '</div>' +
        '<div class="cfx-msg__body">' +
          '<div class="cfx-msg__meta"><span>' + (isUser ? 'Bạn' : 'Advisor') + '</span><time>' + _aiTime(opts.time) + '</time></div>' +
          '<div class="cfx-msg__bubble cfx-md">' + content + '</div>' +
          actions +
        '</div>' +
      '</div>';
    out.insertAdjacentHTML('beforeend', html);
    out.scrollTop = out.scrollHeight;
    return out.lastElementChild;
  }

  function _showAILoading(message) {
    _aiPreviewText = '';
    var out = _qs('#hub-cf-ai-output');
    if (!out) return;
    _clearAILoading();
    var empty = out.querySelector('.cfx-empty');
    if (empty) empty.remove();

    out.insertAdjacentHTML('beforeend',
      '<div class="cfx-msg cfx-msg--ai" data-loading="1">' +
        '<div class="cfx-msg__avatar">' + AI_ICON.spark + '</div>' +
        '<div class="cfx-msg__body">' +
          '<div class="cfx-msg__meta"><span>Advisor</span></div>' +
          '<div class="cfx-msg__bubble cfx-typing"><span class="cfx-typing__dots"><i></i><i></i><i></i></span><span class="cfx-typing__text">' + _escHtml(message || _aiStatusSteps()[0]) + '</span></div>' +
        '</div>' +
      '</div>');
    out.scrollTop = out.scrollHeight;

    var t0 = Date.now();
    _aiState._loadingTimer = setInterval(function () {
      var t = _qs('.cfx-typing__text');
      if (!t) return;
      var steps = _aiStatusSteps();
      var secs = Math.floor((Date.now() - t0) / 1000);
      var step = Math.floor((Date.now() - t0) / 2200) % steps.length;
      t.textContent = steps[step] + (secs >= 4 ? ' · ' + secs + 's' : '');
    }, 1000);
  }

  function _clearAILoading() {
    if (_aiState._loadingTimer) { clearInterval(_aiState._loadingTimer); _aiState._loadingTimer = null; }
    var out = _qs('#hub-cf-ai-output');
    if (!out) return;
    Array.prototype.forEach.call(out.querySelectorAll('[data-loading]'), function (el) { el.remove(); });
  }

  function _renderAIResponse(text) {
    _clearAILoading();
    _appendAIChatBubble(text, 'assistant', { time: Date.now() });
  }

  function _showAIError(message) {
    _clearAILoading();
    _appendAIChatBubble(message, 'assistant', { isError: true, time: Date.now() });
  }

  function _renderChatHistory() {
    var out = _qs('#hub-cf-ai-output');
    if (!out) return;
    out.innerHTML = '';
    if (!_aiState.conversationHistory.length) {
      out.innerHTML = _aiEmptyStateHTML();
      _cvRenderAll();
      return;
    }
    _aiState.conversationHistory.forEach(function (msg) {
      _appendAIChatBubble(msg.content, msg.role === 'user' ? 'user' : 'assistant', { time: msg.timestamp });
    });
    out.scrollTop = out.scrollHeight;
    _cvRenderAll();
  }

  function _setAIBusy(busy) {
    var btn = _qs('#cf-ai-ask-btn');
    var root = _qs('#cfx-ai');
    if (root) root.classList.toggle('is-busy', !!busy);
    if (btn) {
      btn.innerHTML = busy ? AI_ICON.stop : AI_ICON.send;
      btn.title = busy ? 'Dừng' : 'Gửi (Enter)';
      btn.setAttribute('aria-label', busy ? 'Dừng phản hồi' : 'Gửi câu hỏi');
    }
    var status = _qs('#cfx-ai-status');
    if (status) status.textContent = busy ? 'Đang phân tích…' : _aiReadyLabel();
  }

  function _aiReadyLabel() {
    return _getAIKey(_aiState.provider) ? 'Sẵn sàng' : 'Chưa có API key';
  }

  // Ô chọn model Gemini: chỉ hiện khi đang dùng Gemini, luôn khớp với model đã lưu
  function _syncAIModelPicker() {
    var sel = _qs('#cf-ai-gemini-model');
    if (!sel) return;
    sel.value = _aiSafeGeminiModel(_aiState.geminiModel);
    sel.hidden = _aiState.provider !== 'gemini';
  }

  function _updateAIStatus() {
    var dot = _qs('#cfx-ai-dot');
    var hasKey = !!_getAIKey(_aiState.provider);
    if (dot) dot.classList.toggle('is-off', !hasKey);
    var status = _qs('#cfx-ai-status');
    if (status && !_aiState.isLoading) status.textContent = _aiReadyLabel();
  }

  function _switchAITab(tab) {
    if (tab !== 'plan' && tab !== 'chat') tab = 'plan';
    _aiState.tab = tab;
    ['plan', 'chat'].forEach(function (t) {
      var btn = _qs('#cfx-tab-' + t);
      var panel = _qs('#cfx-panel-' + t);
      if (btn) { btn.classList.toggle('is-active', t === tab); btn.setAttribute('aria-selected', String(t === tab)); btn.tabIndex = t === tab ? 0 : -1; }
      if (panel) panel.hidden = t !== tab;
    });
    if (tab === 'chat') {
      var out = _qs('#hub-cf-ai-output');
      if (out) out.scrollTop = out.scrollHeight;
    }
    _saveAIState();
  }

  function _autoGrowPrompt() {
    var el = _qs('#cf-ai-prompt');
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }

  // ─────────────────────────────────────────────────────────────
  //  Luồng hỏi đáp chính
  // ─────────────────────────────────────────────────────────────

  function _abortAIRequest() {
    if (_aiState.abortController) _aiState.abortController.abort();
  }

  function _aiRegenerate() {
    if (_aiState.isLoading) return;
    var h = _aiState.conversationHistory;
    if (h.length && h[h.length - 1].role !== 'user') h.pop();
    var last = h.length && h[h.length - 1].role === 'user' ? h.pop() : null;
    if (!last) return;
    _saveAIState();
    _renderChatHistory();
    _handleAIAdvisorQuery(last.content);
  }

  async function _handleAIAdvisorQuery(forcedText) {
    var promptInput = _qs('#cf-ai-prompt');
    var providerSelect = _qs('#cf-ai-provider');
    if (!promptInput || !providerSelect) return;
    if (_aiState.isLoading) return;

    var userQuery = (typeof forcedText === 'string' ? forcedText : promptInput.value).trim();
    if (!userQuery) return;

    _switchAITab('chat');

    var provider = providerSelect.value;
    _aiState.provider = provider;

    var apiKey = _getAIKey(provider);
    if (!apiKey) {
      _appendAIChatBubble(userQuery, 'user', { time: Date.now() });
      _showAIError('Chưa có API key cho mô hình này. Mở Cài đặt (biểu tượng chìa khoá phía trên) để nhập key rồi hỏi lại.');
      _aiState.conversationHistory.push({ role: 'user', content: userQuery, timestamp: Date.now() });
      _saveAIState();
      promptInput.value = '';
      _autoGrowPrompt();
      return;
    }

    _aiState.abortController = new AbortController();
    var signal = _aiState.abortController.signal;
    var requestId = ++_aiState.requestId;

    _aiState.isLoading = true;
    _aiState.lastPrompt = userQuery;
    _aiState.lastError = null;
    _setAIBusy(true);

    _appendAIChatBubble(userQuery, 'user', { time: Date.now() });
    _aiState.conversationHistory.push({ role: 'user', content: userQuery, timestamp: Date.now() });
    _saveAIState();
    promptInput.value = '';
    _autoGrowPrompt();
    _showAILoading();

    try {
      var req = _aiBuildRequest(userQuery);
      _aiState.usedGeminiModel = null;
      var responseText;
      if (provider === 'nvidia') {
        try {
          responseText = await _callNvidiaAPI(req, apiKey, signal, _aiStreamPreview);
        } catch (nvErr) {
          // Nvidia treo/quá tải -> tự chuyển sang Gemini nếu đã có key (trừ khi người dùng bấm dừng hoặc sai key)
          var gKey = _getAIKey('gemini');
          if (signal.aborted || !gKey || /401|403|API key/i.test(String((nvErr && nvErr.message) || ''))) throw nvErr;
          console.warn('[CashFlow AI] Nvidia failed, falling back to Gemini:', nvErr);
          _showToast('Nvidia chưa phản hồi, chuyển sang Gemini…');
          _showAILoading();
          responseText = await _callGeminiAPI(req, gKey, signal, _aiStreamPreview);
        }
      } else {
        responseText = await _callGeminiAPI(req, apiKey, signal, _aiStreamPreview);
      }

      if (requestId !== _aiState.requestId) return;

      if (_aiState.usedGeminiModel && _aiState.usedGeminiModel !== _aiSafeGeminiModel(_aiState.geminiModel)) {
        _showToast(_aiGeminiLabel(_aiSafeGeminiModel(_aiState.geminiModel)) + ' đang quá tải, đã dùng ' + _aiGeminiLabel(_aiState.usedGeminiModel));
      }

      _aiState.currentResponse = responseText;
      _aiState.conversationHistory.push({ role: 'assistant', content: responseText, timestamp: Date.now() });
      _saveAIState();
      _renderAIResponse(responseText);

    } catch (error) {
      if (requestId !== _aiState.requestId) return;

      if (error && error.name === 'AbortError' && signal.aborted && _aiState.userAborted) {
        _clearAILoading();
        _showToast('Đã dừng phản hồi');
      } else {
        console.error('[CashFlow AI] Error:', error);
        _aiState.lastError = _aiFriendlyError(error);
        _showAIError(_aiState.lastError);
      }
    } finally {
      if (requestId === _aiState.requestId) {
        _aiState.isLoading = false;
        _aiState.abortController = null;
        _aiState.userAborted = false;
        _clearAILoading();
        _setAIBusy(false);
        var inp = _qs('#cf-ai-prompt');
        if (inp) inp.focus();
      }
    }
  }

  // ─────────────────────────────────────────────────────────────
  //  Key modal
  // ─────────────────────────────────────────────────────────────

  function _openAIKeyModal() {
    var modal = document.getElementById('cf-ai-key-modal');
    if (!modal) return;
    document.getElementById('cf-key-gemini').value = localStorage.getItem('gemini_api_key') || '';
    document.getElementById('cf-key-nvidia').value = localStorage.getItem('nvidia_api_key') || '';
    modal.style.display = 'flex';
    requestAnimationFrame(function () { modal.classList.add('hub-cf-ai-key-modal--visible'); });
    setTimeout(function () { var el = document.getElementById('cf-key-gemini'); if (el) el.focus(); }, 150);
  }

  function _closeAIKeyModal() {
    var modal = document.getElementById('cf-ai-key-modal');
    if (!modal) return;
    modal.classList.remove('hub-cf-ai-key-modal--visible');
    setTimeout(function () { modal.style.display = 'none'; }, 300);
  }

  function _saveAIKeys() {
    var geminiKey = document.getElementById('cf-key-gemini').value.trim();
    var nvidiaKey = document.getElementById('cf-key-nvidia').value.trim();
    if (geminiKey) localStorage.setItem('gemini_api_key', geminiKey);
    if (nvidiaKey) localStorage.setItem('nvidia_api_key', nvidiaKey);
    _closeAIKeyModal();
    _updateAIStatus();
    _showToast('✅ Đã lưu API Keys thành công!');
  }

  function _clearAIKeys() {
    localStorage.removeItem('gemini_api_key');
    localStorage.removeItem('nvidia_api_key');
    document.getElementById('cf-key-gemini').value = '';
    document.getElementById('cf-key-nvidia').value = '';
    _updateAIStatus();
    _showToast('✅ Đã xóa API Keys!');
  }

  // ─────────────────────────────────────────────────────────────
  //  Gắn sự kiện (event delegation trên #cfx-ai)
  // ─────────────────────────────────────────────────────────────

  var _aiEscBound = false;

  function _bindAIAdvisorEvents() {
    var root = document.getElementById('cfx-ai');
    var modal = document.getElementById('cf-ai-key-modal');

    if (root && !root.dataset.bound) {
      root.dataset.bound = '1';
      _cvBindEvents(root);

      root.addEventListener('click', function (e) {
        var t = e.target;

        var tabBtn = t.closest('.cfx-tab');
        if (tabBtn) { _switchAITab(tabBtn.dataset.tab); return; }

        var rateBtn = t.closest('[data-rate]');
        if (rateBtn) { _aiSetTargetRate(parseInt(rateBtn.dataset.rate, 10)); _renderSpendingPlan(); updateDashboardTotals(); return; }

        var promptBtn = t.closest('[data-ai-prompt]');
        if (promptBtn) { _handleAIAdvisorQuery(promptBtn.getAttribute('data-ai-prompt')); return; }

        var actBtn = t.closest('[data-act]');
        if (actBtn) {
          var act = actBtn.dataset.act;
          if (act === 'regen') { _aiRegenerate(); return; }
          if (act === 'copy') {
            var bubble = actBtn.closest('.cfx-msg__body').querySelector('.cfx-msg__bubble');
            var txt = bubble ? bubble.innerText : '';
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(txt).then(function () { _showToast('Đã sao chép'); }, function () { _showToast('Không sao chép được'); });
            }
            return;
          }
        }

        if (t.closest('#cfx-ai-new')) { _cvNew(); return; }

        if (t.closest('#cf-ai-settings-btn')) { _openAIKeyModal(); return; }

        if (t.closest('#cf-ai-ask-btn')) {
          if (_aiState.isLoading) { _aiState.userAborted = true; _abortAIRequest(); }
          else _handleAIAdvisorQuery();
        }
      });

      root.addEventListener('keydown', function (e) {
        if (e.target && e.target.id === 'cf-ai-prompt' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
          e.preventDefault();
          _handleAIAdvisorQuery();
        }
      });

      root.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'cf-ai-prompt') _autoGrowPrompt();
      });

      root.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'cf-ai-provider') {
          _aiState.provider = e.target.value;
          _saveAIState();
          _syncAIModelPicker();
          _updateAIStatus();
        }
        if (e.target && e.target.id === 'cf-ai-gemini-model') {
          _aiState.geminiModel = _aiSafeGeminiModel(e.target.value);
          _saveAIState();
        }
      });
    }

    if (modal && !modal.dataset.bound) {
      modal.dataset.bound = '1';
      var on = function (id, fn) { var el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
      on('cf-key-close', _closeAIKeyModal);
      on('cf-key-close-bottom', _closeAIKeyModal);
      on('cf-key-save', _saveAIKeys);
      on('cf-key-clear', _clearAIKeys);
      modal.addEventListener('click', function (e) { if (e.target === modal) _closeAIKeyModal(); });
    }

    if (!_aiEscBound) {
      _aiEscBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        var m = document.getElementById('cf-ai-key-modal');
        if (m && m.style.display === 'flex') _closeAIKeyModal();
      });
    }
  }

  // ============================================================
  //   SAVINGS GOALS — Mục tiêu tiết kiệm có tiến độ
  //   • Dữ liệu: _data.goals = [{ id, name, icon, target, deadline, status, contribs[] }]
  //   • Nạp/rút có thể chuyển tiền thật giữa ví (Bank/Cash) ⇄ quỹ tiết kiệm
  //     bằng 2 giao dịch "chuyển khoản nội bộ" (không tính vào Thu/Chi).
  // ============================================================

  var GL_ICONS = ['🎯', '💻', '✈️', '🏠', '🚗', '📱', '🎓', '💍', '💰', '🎁', '🏖️', '📈'];
  // Bảng emoji mở rộng (chỉ dùng emoji phổ biến, hiển thị được trên hầu hết hệ điều hành)
  var GL_ICONS_MORE = ['🏍️', '🚲', '⌚', '🎧', '🎮', '📷', '🎸', '🎹', '🎨', '📚', '☕', '🍜', '🍕', '🐶', '🐱', '🐷',
    '🌴', '⛰️', '🏕️', '🎡', '🏋️', '⚽', '🏸', '👟', '👗', '👜', '💄', '💎', '🏦', '💳', '👶', '🧳',
    '🛋️', '🔧', '🏡', '🎂', '💒', '🩺', '🌏', '🚀', '🔥', '⭐', '❤️', '🛡️'];
  var GL_ICON_IMG_PX = 96;            // ảnh tùy chỉnh được thu về 96×96
  var GL_ICON_IMG_MAX_BYTES = 6 * 1024 * 1024;
  var GL_ICON_DATA_MAX = 60000;       // chặn data-URL quá lớn khi đọc từ dữ liệu cũ/đồng bộ

  /** Ảnh tùy chỉnh được lưu dưới dạng data-URL (đã kiểm tra chặt nên chèn thẳng vào src là an toàn) */
  function _glIsImgIcon(ic) {
    return typeof ic === 'string' && ic.length < GL_ICON_DATA_MAX && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(ic);
  }
  /** Chuẩn hóa icon: giữ ảnh hợp lệ, hoặc cắt chuỗi còn tối đa 2 ký tự/emoji */
  function _glNormIcon(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (_glIsImgIcon(s)) return s;
    s = s.replace(/[<>&"'`]/g, '');
    var segs;
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      segs = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), function (x) { return x.segment; });
    } else { segs = Array.from(s); }
    return segs.slice(0, 2).join('');
  }
  function _glIconHTML(ic) {
    if (_glIsImgIcon(ic)) return '<img class="cfg-ico-img" src="' + ic + '" alt="" draggable="false">';
    return _escHtml(_glNormIcon(ic) || '🎯');
  }
  /** Đọc file ảnh → cắt vuông giữa ảnh → 96×96 → data-URL (webp nếu trình duyệt hỗ trợ, ngược lại png) */
  function _glImageToIcon(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('type'));
      if (file.size > GL_ICON_IMG_MAX_BYTES) return reject(new Error('size'));
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('read')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('read')); };
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
            if (!w || !h) return reject(new Error('read'));
            var side = Math.min(w, h), sx = (w - side) / 2, sy = (h - side) / 2;
            var cv = document.createElement('canvas'); cv.width = cv.height = GL_ICON_IMG_PX;
            var cx = cv.getContext('2d');
            cx.imageSmoothingQuality = 'high';
            cx.drawImage(img, sx, sy, side, side, 0, 0, GL_ICON_IMG_PX, GL_ICON_IMG_PX);
            var out = cv.toDataURL('image/webp', 0.88);
            if (out.indexOf('data:image/webp') !== 0) out = cv.toDataURL('image/png');
            resolve(out);
          } catch (err) { reject(new Error('read')); }
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  var GL_BACKUP_KEY = 'hub_cf_goals_backup_v1';
  var IMPORT_BACKUP_KEY = 'hub_cf_preimport_backup_v1';   // bản sao dữ liệu trước lần nhập Excel gần nhất
  var GL_DAYS_PER_MONTH = 30.4375;

  var GOALS_I18N = {
    vi: {
      title: 'Mục tiêu tiết kiệm', subActive: '{n} mục tiêu đang thực hiện', subEmpty: 'Đặt mục tiêu để biết mỗi tháng cần để dành bao nhiêu',
      btnNew: 'Mục tiêu mới',
      sumSaved: 'Đã tích lũy', sumOf: 'trên tổng mục tiêu {v}',
      sumPool: 'Quỹ tiết kiệm', sumPoolFree: 'Đã gán {a} · chưa gán {f}',
      sumPoolOver: 'Mục tiêu đang vượt quỹ {v} — kiểm tra số dư tiết kiệm',
      sumMonth: 'Nạp trong tháng này', sumMonthSub: 'Cần khoảng {v}/tháng cho tất cả mục tiêu có hạn',
      sumMonthSubNone: 'Đặt hạn cho mục tiêu để có con số cần nạp mỗi tháng',
      stAchieved: 'Hoàn thành', stAhead: 'Vượt kế hoạch', stOnTrack: 'Đúng tiến độ', stBehind: 'Chậm tiến độ',
      stStalled: 'Chưa nạp gần đây', stOverdue: 'Quá hạn', stOpen: 'Không đặt hạn', stNew: 'Mới bắt đầu',
      tipNew: 'Mục tiêu mới! Nạp khoảng {v}/tháng để về đích đúng hạn.', tipNewOpen: 'Mục tiêu mới! Nạp khoản đầu tiên để bắt đầu theo dõi tốc độ.',
      lblDeadline: 'Thời hạn', lblNeed: 'Cần để dành', lblPace: 'Đang để dành', lblProjected: 'Dự kiến đạt', lblThisMonth: 'Tháng này',
      dueDaysLeft: '{d} · còn {n} ngày', dueToday: '{d} · hôm nay là hạn chót', dueOverdue: '{d} · quá hạn {n} ngày', dueNone: 'Không đặt hạn',
      needMonth: '{m}/tháng · ≈ {w}/tuần', needShort: '{t} trong {n} ngày · ≈ {w}/tuần',
      paceNone: 'Chưa có dữ liệu', paceVal: '{v}/tháng',
      projNone: 'Chưa đủ dữ liệu', projDone: 'Đã đạt',
      monthVal: 'Đã nạp {a}', monthValNeed: 'Đã nạp {a} / cần {n}',
      tipBehind: 'Nạp thêm khoảng {v}/tháng để kịp hạn.', tipStalled: 'Hãy nạp một khoản nhỏ tháng này để giữ nhịp.',
      tipOverdue: 'Hãy dời hạn hoặc tăng số tiền nạp. Còn thiếu {v}.', tipAhead: 'Bạn đang vượt kế hoạch. Có thể hoàn thành sớm hơn hạn.',
      tipAchieved: 'Hoàn thành ngày {d}. Chúc mừng bạn!', tipOk: 'Giữ nhịp này là bạn sẽ về đích đúng hạn.',
      remaining: 'Còn thiếu {v}',
      btnDeposit: 'Nạp tiền', btnWithdraw: 'Rút', btnHistory: 'Lịch sử', btnHistoryHide: 'Ẩn lịch sử',
      btnEdit: 'Sửa', btnArchive: 'Lưu trữ', btnRestore: 'Khôi phục', btnDelete: 'Xóa', btnDeleteConfirm: 'Bấm lần nữa để xóa',
      archivedShow: 'Mục tiêu đã lưu trữ ({n})', archivedHide: 'Ẩn mục tiêu đã lưu trữ',
      histEmpty: 'Chưa có lần nạp nào.', histDeposit: 'Nạp', histWithdraw: 'Rút', histInitial: 'Số dư ban đầu',
      histFromBank: 'từ Ngân hàng', histFromCash: 'từ Tiền mặt', histToBank: 'về Ngân hàng', histToCash: 'về Tiền mặt', histNoWallet: 'không đổi ví',
      histRemove: 'Xóa lần này',
      emptyTitle: 'Chưa có mục tiêu nào', emptyBody: 'Bắt đầu nhanh với một mẫu bên dưới, hoặc tự tạo mục tiêu của riêng bạn.',
      tplEmergency: 'Quỹ khẩn cấp', tplTravel: 'Du lịch', tplGadget: 'Mua sắm lớn',
      tplEmergencyHint: '3 tháng chi tiêu ≈ {v}',
      mNewTitle: 'Mục tiêu mới', mEditTitle: 'Sửa mục tiêu',
      lblName: 'Tên mục tiêu', phName: 'VD: Laptop mới, Du lịch Nhật…', lblIcon: 'Biểu tượng',
      icoCustom: 'Tùy chỉnh biểu tượng', icoTextPh: 'Nhập hoặc dán emoji / ký tự (tối đa 2)…', icoTextLbl: 'Emoji hoặc ký tự',
      icoUpload: 'Tải ảnh lên', icoReset: 'Mặc định', icoPalette: 'Chọn thêm emoji',
      icoHint: 'Ảnh được cắt vuông, thu nhỏ 96×96 và lưu cùng dữ liệu mục tiêu.',
      icoErrType: 'Vui lòng chọn một file ảnh (PNG, JPG, WEBP, SVG…).', icoErrSize: 'Ảnh quá lớn (tối đa 6 MB).', icoErrRead: 'Không đọc được ảnh này, hãy thử ảnh khác.',
      lblTarget: 'Số tiền mục tiêu', phAmount: 'VD: 25000000 hoặc 25m', lblDeadlineOpt: 'Thời hạn (tuỳ chọn)',
      chipNoDeadline: 'Không đặt hạn', chip3m: '+3 tháng', chip6m: '+6 tháng', chip1y: '+1 năm', chip2y: '+2 năm',
      lblInitial: 'Đã có sẵn trong quỹ tiết kiệm', hintInitial: 'Số tiền bạn đã để dành từ trước cho mục tiêu này. Không trừ vào ví.',
      sumNeed: 'Cần để dành khoảng {m}/tháng trong {n} tháng', sumNoDeadline: 'Không đặt hạn — app sẽ dự báo ngày đạt theo tốc độ bạn nạp.',
      errName: 'Hãy đặt tên cho mục tiêu', errTarget: 'Số tiền mục tiêu phải lớn hơn 0', errDeadline: 'Hạn phải sau hôm nay',
      errInitial: 'Số tiền đã có không được vượt mục tiêu',
      cDepositTitle: 'Nạp tiền vào “{name}”', cWithdrawTitle: 'Rút tiền từ “{name}”',
      lblAmount: 'Số tiền', lblFrom: 'Lấy tiền từ', lblTo: 'Trả tiền về', lblDate: 'Ngày', lblNote: 'Ghi chú (tuỳ chọn)',
      optBank: 'Ngân hàng', optCash: 'Tiền mặt', optNoneDeposit: 'Không đổi ví', optNoneWithdraw: 'Không đổi ví',
      walletBal: 'Số dư {w}: {v}', walletLow: 'Số dư {w} không đủ ({v}). Vẫn có thể ghi nhận nếu số dư chưa đồng bộ.',
      hintNoneDeposit: 'Tiền đã nằm sẵn trong quỹ tiết kiệm — chỉ tăng số dư của mục tiêu.',
      hintNoneWithdraw: 'Chỉ giảm số dư của mục tiêu, không chuyển tiền về ví.',
      hintTransferDeposit: 'Chuyển {w} → quỹ tiết kiệm. Không tính là chi tiêu.', hintTransferWithdraw: 'Chuyển quỹ tiết kiệm → {w}. Không tính là thu nhập.',
      prevAfter: 'Sau khi lưu: {s} / {t} ({p}%)', prevDone: 'Sau khi lưu: đạt mục tiêu 🎉',
      errAmount: 'Nhập số tiền lớn hơn 0', errWithdrawMax: 'Không thể rút quá số đã tích lũy ({v})', errDate: 'Chọn ngày hợp lệ',
      chipSuggest: 'Gợi ý tháng này: {v}',
      btnCancel: 'Huỷ', btnSave: 'Lưu', btnSaveDeposit: 'Nạp tiền', btnSaveWithdraw: 'Rút tiền', btnCreate: 'Tạo mục tiêu',
      txDeposit: 'Nạp mục tiêu: {name}', txWithdraw: 'Rút từ mục tiêu: {name}',
      toastCreated: '🎯 Đã tạo mục tiêu “{name}”', toastUpdated: '✅ Đã cập nhật “{name}”',
      toastDeposited: '✅ Đã nạp {v} vào “{name}”', toastWithdrawn: '✅ Đã rút {v} từ “{name}”',
      toastAchieved: '🎉 Chúc mừng! Bạn đã hoàn thành “{name}”', toastDeleted: '🗑️ Đã xóa mục tiêu “{name}” (tiền vẫn nằm trong quỹ tiết kiệm)',
      toastArchived: '📦 Đã lưu trữ “{name}”', toastRestored: '♻️ Đã khôi phục “{name}”', toastContribRemoved: '🗑️ Đã xóa lần nạp/rút này',
      ariaProgress: '{name}: đạt {p}%', close: 'Đóng'
    },
    en: {
      title: 'Savings goals', subActive: '{n} active goals', subEmpty: 'Set a goal to see how much to save each month',
      btnNew: 'New goal',
      sumSaved: 'Saved so far', sumOf: 'of {v} total target',
      sumPool: 'Savings pool', sumPoolFree: 'Assigned {a} · unassigned {f}',
      sumPoolOver: 'Goals exceed the savings pool by {v} — check your savings balance',
      sumMonth: 'Added this month', sumMonthSub: 'About {v}/month needed across goals with a deadline',
      sumMonthSubNone: 'Add a deadline to a goal to get a monthly amount',
      stAchieved: 'Achieved', stAhead: 'Ahead of plan', stOnTrack: 'On track', stBehind: 'Behind schedule',
      stStalled: 'No recent deposits', stOverdue: 'Overdue', stOpen: 'No deadline', stNew: 'Just started',
      tipNew: 'New goal! Save about {v}/month to finish on time.', tipNewOpen: 'New goal! Add your first deposit to start tracking your pace.',
      lblDeadline: 'Deadline', lblNeed: 'Needed', lblPace: 'Current pace', lblProjected: 'Projected', lblThisMonth: 'This month',
      dueDaysLeft: '{d} · {n} days left', dueToday: '{d} · due today', dueOverdue: '{d} · {n} days overdue', dueNone: 'No deadline',
      needMonth: '{m}/month · ≈ {w}/week', needShort: '{t} in {n} days · ≈ {w}/week',
      paceNone: 'No data yet', paceVal: '{v}/month',
      projNone: 'Not enough data', projDone: 'Reached',
      monthVal: 'Added {a}', monthValNeed: 'Added {a} / need {n}',
      tipBehind: 'Add about {v} more per month to meet the deadline.', tipStalled: 'Add a small amount this month to keep the habit.',
      tipOverdue: 'Extend the deadline or save more. {v} still to go.', tipAhead: 'You are ahead of plan — you could finish early.',
      tipAchieved: 'Completed on {d}. Congratulations!', tipOk: 'Keep this pace and you will finish on time.',
      remaining: '{v} to go',
      btnDeposit: 'Add money', btnWithdraw: 'Withdraw', btnHistory: 'History', btnHistoryHide: 'Hide history',
      btnEdit: 'Edit', btnArchive: 'Archive', btnRestore: 'Restore', btnDelete: 'Delete', btnDeleteConfirm: 'Click again to delete',
      archivedShow: 'Archived goals ({n})', archivedHide: 'Hide archived goals',
      histEmpty: 'No deposits yet.', histDeposit: 'Deposit', histWithdraw: 'Withdraw', histInitial: 'Starting balance',
      histFromBank: 'from Bank', histFromCash: 'from Cash', histToBank: 'to Bank', histToCash: 'to Cash', histNoWallet: 'no wallet change',
      histRemove: 'Remove this entry',
      emptyTitle: 'No goals yet', emptyBody: 'Start quickly with a template below, or create your own goal.',
      tplEmergency: 'Emergency fund', tplTravel: 'Travel', tplGadget: 'Big purchase',
      tplEmergencyHint: '3 months of spending ≈ {v}',
      mNewTitle: 'New goal', mEditTitle: 'Edit goal',
      lblName: 'Goal name', phName: 'e.g. New laptop, Japan trip…', lblIcon: 'Icon',
      icoCustom: 'Custom icon', icoTextPh: 'Type or paste an emoji / character (max 2)…', icoTextLbl: 'Emoji or character',
      icoUpload: 'Upload image', icoReset: 'Default', icoPalette: 'More emoji',
      icoHint: 'Images are center-cropped, resized to 96×96 and stored with the goal.',
      icoErrType: 'Please choose an image file (PNG, JPG, WEBP, SVG…).', icoErrSize: 'Image is too large (max 6 MB).', icoErrRead: 'Could not read this image, try another one.',
      lblTarget: 'Target amount', phAmount: 'e.g. 25000000 or 25m', lblDeadlineOpt: 'Deadline (optional)',
      chipNoDeadline: 'No deadline', chip3m: '+3 months', chip6m: '+6 months', chip1y: '+1 year', chip2y: '+2 years',
      lblInitial: 'Already in your savings', hintInitial: 'Money you have already set aside for this goal. It will not be deducted from a wallet.',
      sumNeed: 'You need to save about {m}/month for {n} months', sumNoDeadline: 'No deadline — the app will project your finish date from your pace.',
      errName: 'Give your goal a name', errTarget: 'Target must be greater than 0', errDeadline: 'Deadline must be after today',
      errInitial: 'Starting amount cannot exceed the target',
      cDepositTitle: 'Add money to “{name}”', cWithdrawTitle: 'Withdraw from “{name}”',
      lblAmount: 'Amount', lblFrom: 'Take money from', lblTo: 'Return money to', lblDate: 'Date', lblNote: 'Note (optional)',
      optBank: 'Bank', optCash: 'Cash', optNoneDeposit: 'No wallet change', optNoneWithdraw: 'No wallet change',
      walletBal: '{w} balance: {v}', walletLow: '{w} balance is not enough ({v}). You can still record it if your balance is out of sync.',
      hintNoneDeposit: 'Money is already in your savings — only the goal balance increases.',
      hintNoneWithdraw: 'Only lowers the goal balance; no money moves back to a wallet.',
      hintTransferDeposit: 'Transfer {w} → savings pool. Not counted as spending.', hintTransferWithdraw: 'Transfer savings pool → {w}. Not counted as income.',
      prevAfter: 'After saving: {s} / {t} ({p}%)', prevDone: 'After saving: goal reached 🎉',
      errAmount: 'Enter an amount greater than 0', errWithdrawMax: 'Cannot withdraw more than saved ({v})', errDate: 'Pick a valid date',
      chipSuggest: 'Suggested this month: {v}',
      btnCancel: 'Cancel', btnSave: 'Save', btnSaveDeposit: 'Add money', btnSaveWithdraw: 'Withdraw', btnCreate: 'Create goal',
      txDeposit: 'Goal deposit: {name}', txWithdraw: 'Goal withdrawal: {name}',
      toastCreated: '🎯 Goal “{name}” created', toastUpdated: '✅ “{name}” updated',
      toastDeposited: '✅ Added {v} to “{name}”', toastWithdrawn: '✅ Withdrew {v} from “{name}”',
      toastAchieved: '🎉 Congratulations! You completed “{name}”', toastDeleted: '🗑️ Goal “{name}” deleted (money stays in your savings)',
      toastArchived: '📦 “{name}” archived', toastRestored: '♻️ “{name}” restored', toastContribRemoved: '🗑️ Entry removed',
      ariaProgress: '{name}: {p}% complete', close: 'Close'
    }
  };

  function _gl_t(key, vars) {
    var lang = _getCFLang();
    var dict = GOALS_I18N[lang] || GOALS_I18N.vi;
    var s = dict[key];
    if (s === undefined) s = GOALS_I18N.vi[key];
    if (s === undefined) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] !== undefined ? vars[k] : ''; });
    return s;
  }

  // ── Trạng thái giao diện (giữ qua các lần render lại) ──
  var _glUI = { expanded: {}, showArchived: false, confirmDelete: null, modal: null, cWallet: 'bank', iconPick: GL_ICONS[0], lastFocus: null };
  var _glEscBound = false;

  // ─────────────────────────────────────────────────────────────
  //  Dữ liệu & lưu trữ
  // ─────────────────────────────────────────────────────────────

  function _glEnsure() {
    if (!_data) return [];
    if (!Array.isArray(_data.goals)) {
      var restored = null;
      try { restored = JSON.parse(localStorage.getItem(GL_BACKUP_KEY) || 'null'); } catch (_) {}
      _data.goals = Array.isArray(restored) ? restored : [];
    }
    return _data.goals;
  }

  /** Bản sao dự phòng trên máy: phòng khi lớp lưu đám mây bỏ qua trường `goals` lạ */
  function _glBackup() {
    try { localStorage.setItem(GL_BACKUP_KEY, JSON.stringify(_data.goals || [])); } catch (_) {}
  }

  function _glSave() {
    _glBackup();
    _debouncedPersist();
    _renderAllViews();
    _updateChart();
  }

  function _glId(prefix) { return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function _glFind(id) { return _glEnsure().find(function (g) { return g.id === id; }) || null; }
  function _glSaved(g) { return (g.contribs || []).reduce(function (s, c) { return s + (Number(c.amount) || 0); }, 0); }
  function _glWalletName(w) { return w === 'cash' ? _gl_t('optCash') : _gl_t('optBank'); }
  function _glIso(day, month, year) { return year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0'); }

  // ─────────────────────────────────────────────────────────────
  //  ENGINE: tiến độ, tốc độ, dự báo (thuần tính toán)
  // ─────────────────────────────────────────────────────────────

  function _glMetrics(g) {
    var today = _todayISO();
    var target = Number(g.target) || 0;
    var saved = Math.max(0, _glSaved(g));
    var remaining = Math.max(0, target - saved);
    var m = {
      saved: saved, target: target, remaining: remaining,
      pct: target > 0 ? Math.min(100, (saved / target) * 100) : 0,
      achieved: target > 0 && saved >= target,
      daysLeft: null, monthsLeft: null, needMonth: null, needWeek: null, short: false,
      paceMonth: 0, projectedISO: null, thisMonth: 0, status: 'open', tone: 'info'
    };

    // Tốc độ để dành: các lần nạp (trừ số dư ban đầu) trong tối đa 90 ngày gần nhất
    var created = g.createdAt ? new Date(g.createdAt) : new Date();
    var createdISO = _dfToISO(created);
    var age = Math.max(0, _dfDiffDays(createdISO, today) || 0) + 1;
    var win = Math.min(90, Math.max(30, age));
    var fromISO = _dfShift(today, -win, 0);
    var ym = today.slice(0, 7), net = 0, thisMonth = 0, realContribs = 0;
    (g.contribs || []).forEach(function (c) {
      if (c.initial) return;
      realContribs++;
      var amt = Number(c.amount) || 0;
      if (c.date >= fromISO && c.date <= today) net += amt;
      if (c.date && c.date.slice(0, 7) === ym) thisMonth += amt;
    });
    m.thisMonth = Math.max(0, thisMonth);
    m.paceMonth = net > 0 ? net / (win / GL_DAYS_PER_MONTH) : 0;

    // Dự báo ngày đạt
    if (!m.achieved && m.paceMonth > 0) {
      var monthsToGo = remaining / m.paceMonth;
      if (monthsToGo <= 600) m.projectedISO = _dfShift(today, Math.ceil(monthsToGo * GL_DAYS_PER_MONTH), 0);
    }

    // Cần để dành theo hạn
    if (g.deadline) {
      m.daysLeft = _dfDiffDays(today, g.deadline);
      if (!m.achieved && m.daysLeft !== null && m.daysLeft > 0) {
        m.monthsLeft = m.daysLeft / GL_DAYS_PER_MONTH;
        m.short = m.monthsLeft < 1;
        m.needMonth = remaining / Math.max(m.monthsLeft, 1);
        m.needWeek = remaining / Math.max(m.daysLeft / 7, 1);
      }
    }

    // Trạng thái
    if (m.achieved) { m.status = 'achieved'; m.tone = 'gold'; }
    else if (!g.deadline) { m.status = 'open'; m.tone = 'info'; }
    else if (m.daysLeft !== null && m.daysLeft < 0) { m.status = 'overdue'; m.tone = 'danger'; }
    else if (realContribs === 0 && age <= 14) { m.status = 'new'; m.tone = 'info'; }   // vừa tạo: chưa đánh giá chậm/nhanh
    else if (m.paceMonth <= 0) { m.status = 'stalled'; m.tone = 'warn'; }
    else if (m.needMonth && m.paceMonth >= m.needMonth * 1.25) { m.status = 'ahead'; m.tone = 'ok'; }
    else if (m.needMonth && m.paceMonth >= m.needMonth * 0.9) { m.status = 'onTrack'; m.tone = 'ok'; }
    else { m.status = 'behind'; m.tone = 'warn'; }
    return m;
  }

  function _glStatusLabel(status) {
    return _gl_t({ achieved: 'stAchieved', ahead: 'stAhead', onTrack: 'stOnTrack', behind: 'stBehind', stalled: 'stStalled', overdue: 'stOverdue', open: 'stOpen', 'new': 'stNew' }[status] || 'stOpen');
  }

  function _glActive() { return _glEnsure().filter(function (g) { return g.status !== 'archived'; }); }

  /** Chi tiêu trung bình tháng (3 tháng gần nhất có phát sinh) — dùng gợi ý "Quỹ khẩn cấp" */
  function _glAvgMonthlySpend() {
    var now = _currentYearMonth(), vals = [];
    for (var k = 0; k < 4 && vals.length < 3; k++) {
      var s = _aiShiftMonth(now, -k), a = _aiMonthAgg(s.year, s.month);
      if (a.spent > 0 && !(k === 0 && vals.length === 0 && a.count < 3)) vals.push(a.spent);
    }
    return vals.length ? vals.reduce(function (x, y) { return x + y; }, 0) / vals.length : 0;
  }

  function _glFormatAmount(n) { return _formatVNFull(n); }

  // Dữ liệu cho AI Advisor
  function _glAIContext() {
    return _glActive().map(function (g) {
      var m = _glMetrics(g), R = Math.round;
      return {
        name: g.name, target: R(m.target), saved: R(m.saved), remaining: R(m.remaining), progressPct: +m.pct.toFixed(1),
        deadline: g.deadline || null, daysLeft: m.daysLeft,
        neededPerMonth: m.needMonth === null ? null : R(m.needMonth),
        currentPacePerMonth: R(m.paceMonth), addedThisMonth: R(m.thisMonth),
        projectedFinishDate: m.projectedISO, status: m.status
      };
    });
  }

  // ─────────────────────────────────────────────────────────────
  //  Thao tác: tạo / sửa / nạp / rút / xóa
  // ─────────────────────────────────────────────────────────────

  function _glRecheckStatus(g) {
    var m = _glMetrics(g);
    if (g.status === 'archived') return false;
    if (m.achieved && g.status !== 'achieved') { g.status = 'achieved'; g.achievedAt = Date.now(); return true; }
    if (!m.achieved && g.status === 'achieved') { g.status = 'active'; delete g.achievedAt; }
    return false;
  }

  function _glCreateGoal(f) {
    var goals = _glEnsure();
    var g = { id: _glId('goal'), name: f.name, icon: f.icon, target: f.target, deadline: f.deadline || '', createdAt: Date.now(), status: 'active', contribs: [] };
    if (f.initial > 0) {
      g.contribs.push({ id: _glId('c'), amount: f.initial, date: _todayISO(), wallet: 'none', txIds: [], note: '', initial: true, createdAt: Date.now() });
    }
    goals.push(g);
    var achieved = _glRecheckStatus(g);
    _glSave();
    _showToast(_gl_t('toastCreated', { name: g.name }));
    if (achieved) _showToast(_gl_t('toastAchieved', { name: g.name }));
  }

  function _glUpdateGoal(id, f) {
    var g = _glFind(id); if (!g) return;
    g.name = f.name; g.icon = f.icon; g.target = f.target; g.deadline = f.deadline || '';
    var achieved = _glRecheckStatus(g);
    _glSave();
    _showToast(_gl_t('toastUpdated', { name: g.name }));
    if (achieved) _showToast(_gl_t('toastAchieved', { name: g.name }));
  }

  function _glMakeTx(type, wallet, amount, iso, desc, goalId) {
    var p = iso.split('-');
    return { id: _uid(), type: type, amount: amount, year: +p[0], month: +p[1], day: +p[2], desc: desc, category: 'tiet-kiem', source: wallet, goalId: goalId, createdAt: Date.now() };
  }

  /** kind: 'deposit' | 'withdraw'; wallet: 'bank' | 'cash' | 'none' */
  function _glContribute(id, o) {
    var g = _glFind(id); if (!g) return;
    var sign = o.kind === 'withdraw' ? -1 : 1;
    var txIds = [];
    if (o.wallet === 'bank' || o.wallet === 'cash') {
      var desc = _gl_t(o.kind === 'withdraw' ? 'txWithdraw' : 'txDeposit', { name: g.name }) + (o.note ? ' — ' + o.note : '');
      var goalTransfer = _createTransfer({
        amount: o.amount, iso: o.date, desc: desc, goalId: g.id,
        from: o.kind === 'withdraw' ? 'savings' : o.wallet,
        to:   o.kind === 'withdraw' ? o.wallet : 'savings'
      });
      txIds = [goalTransfer.id];
    }
    g.contribs.push({ id: _glId('c'), amount: sign * o.amount, date: o.date, wallet: o.wallet, txIds: txIds, note: o.note || '', createdAt: Date.now() });
    var achieved = _glRecheckStatus(g);
    _glSave();
    _showToast(_gl_t(o.kind === 'withdraw' ? 'toastWithdrawn' : 'toastDeposited', { v: _formatVNFull(o.amount), name: g.name }));
    if (achieved) _showToast(_gl_t('toastAchieved', { name: g.name }));
  }

  function _glRemoveContrib(goalId, cid) {
    var g = _glFind(goalId); if (!g) return;
    var idx = g.contribs.findIndex(function (c) { return c.id === cid; });
    if (idx === -1) return;
    var c = g.contribs[idx];
    if (Array.isArray(c.txIds) && c.txIds.length) {
      _data.transactions = _data.transactions.filter(function (t) { return c.txIds.indexOf(t.id) === -1; });
    }
    g.contribs.splice(idx, 1);
    _glRecheckStatus(g);
    _glSave();
    _showToast(_gl_t('toastContribRemoved'));
  }

  function _glSetArchived(id, archived) {
    var g = _glFind(id); if (!g) return;
    g.status = archived ? 'archived' : 'active';
    if (!archived) _glRecheckStatus(g);
    _glSave();
    _showToast(_gl_t(archived ? 'toastArchived' : 'toastRestored', { name: g.name }));
  }

  function _glDeleteGoal(id) {
    var goals = _glEnsure();
    var i = goals.findIndex(function (g) { return g.id === id; });
    if (i === -1) return;
    var name = goals[i].name;
    goals.splice(i, 1);
    delete _glUI.expanded[id];
    _glUI.confirmDelete = null;
    _glSave();
    _showToast(_gl_t('toastDeleted', { name: name }));
  }

  // ─────────────────────────────────────────────────────────────
  //  Render: khu vực Mục tiêu
  // ─────────────────────────────────────────────────────────────

  var GL_ICON_SVG = {
    plus: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    archive: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/></svg>',
    trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    restore: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    chev: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>'
  };

  function _glRingSVG(pct) {
    var r = 26, c = 2 * Math.PI * r, dash = (Math.max(0, Math.min(100, pct)) / 100) * c;
    return '<svg class="cfg-ring__svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<circle class="cfg-ring__track" cx="32" cy="32" r="' + r + '" fill="none" stroke-width="6"/>' +
      '<circle class="cfg-ring__val" cx="32" cy="32" r="' + r + '" fill="none" stroke-width="6" stroke-linecap="round" ' +
      'stroke-dasharray="' + dash.toFixed(2) + ' ' + c.toFixed(2) + '" transform="rotate(-90 32 32)"/></svg>';
  }

  function _glMetaRow(label, value, tone) {
    return '<div class="cfg-row' + (tone ? ' is-' + tone : '') + '"><span class="cfg-row__label">' + _escHtml(label) + '</span><span class="cfg-row__value">' + value + '</span></div>';
  }

  function _glCardHTML(g) {
    var e = _escHtml, m = _glMetrics(g), F = _formatVNFull, C = _formatCompactVND;
    var expanded = !!_glUI.expanded[g.id];
    var archived = g.status === 'archived';
    var tone = archived ? 'info' : m.tone;

    // Hạn
    var due;
    if (!g.deadline) due = e(_gl_t('dueNone'));
    else {
      var d = _formatDateISOtoVN(g.deadline);
      if (m.achieved) due = e(d);
      else if (m.daysLeft < 0) due = e(_gl_t('dueOverdue', { d: d, n: Math.abs(m.daysLeft) }));
      else if (m.daysLeft === 0) due = e(_gl_t('dueToday', { d: d }));
      else due = e(_gl_t('dueDaysLeft', { d: d, n: m.daysLeft }));
    }

    var rows = _glMetaRow(_gl_t('lblDeadline'), due, g.deadline && !m.achieved && m.daysLeft !== null && m.daysLeft < 0 ? 'danger' : '');

    if (!m.achieved) {
      if (m.needMonth !== null) {
        rows += _glMetaRow(_gl_t('lblNeed'), e(m.short
          ? _gl_t('needShort', { t: C(m.remaining), n: m.daysLeft, w: C(m.needWeek) })
          : _gl_t('needMonth', { m: C(m.needMonth), w: C(m.needWeek) })));
      }
      rows += _glMetaRow(_gl_t('lblPace'), e(m.paceMonth > 0 ? _gl_t('paceVal', { v: C(m.paceMonth) }) : _gl_t('paceNone')),
        m.needMonth !== null && m.paceMonth > 0 ? (m.paceMonth >= m.needMonth * 0.9 ? 'ok' : 'warn') : '');
      rows += _glMetaRow(_gl_t('lblProjected'), e(m.projectedISO ? _formatDateISOtoVN(m.projectedISO) : _gl_t('projNone')),
        m.projectedISO && g.deadline ? (m.projectedISO <= g.deadline ? 'ok' : 'warn') : '');
      rows += _glMetaRow(_gl_t('lblThisMonth'), e(m.needMonth !== null && !m.short
        ? _gl_t('monthValNeed', { a: C(m.thisMonth), n: C(m.needMonth) }) : _gl_t('monthVal', { a: C(m.thisMonth) })));
    }

    // Lời khuyên một dòng
    var tip = '';
    if (m.status === 'achieved') tip = _gl_t('tipAchieved', { d: _formatDateISOtoVN(_dfToISO(new Date(g.achievedAt || Date.now()))) });
    else if (m.status === 'behind') tip = _gl_t('tipBehind', { v: C(Math.max(0, m.needMonth - m.paceMonth)) });
    else if (m.status === 'stalled') tip = _gl_t('tipStalled');
    else if (m.status === 'overdue') tip = _gl_t('tipOverdue', { v: C(m.remaining) });
    else if (m.status === 'ahead') tip = _gl_t('tipAhead');
    else if (m.status === 'onTrack') tip = _gl_t('tipOk');
    else if (m.status === 'new') tip = m.needMonth !== null ? _gl_t('tipNew', { v: C(m.needMonth) }) : _gl_t('tipNewOpen');

    // Mốc 25/50/75
    var ticks = [25, 50, 75].map(function (p) { return '<b class="' + (m.pct >= p ? 'is-hit' : '') + '" style="left:' + p + '%"></b>'; }).join('');

    // Lịch sử
    var hist = '';
    if (expanded) {
      var list = (g.contribs || []).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0); });
      hist = '<div class="cfg-hist" id="cfg-hist-' + e(g.id) + '">' + (list.length ? list.map(function (c) {
        var neg = Number(c.amount) < 0;
        var where = c.initial ? _gl_t('histInitial')
          : (c.wallet === 'bank' ? _gl_t(neg ? 'histToBank' : 'histFromBank')
            : c.wallet === 'cash' ? _gl_t(neg ? 'histToCash' : 'histFromCash') : _gl_t('histNoWallet'));
        return '<div class="cfg-hist__item"><div class="cfg-hist__main"><strong class="' + (neg ? 'is-neg' : 'is-pos') + '">' + (neg ? '−' : '+') + F(Math.abs(c.amount)) + '</strong>' +
          '<span>' + e(_gl_t(neg ? 'histWithdraw' : 'histDeposit')) + ' · ' + e(where) + (c.note ? ' · ' + e(c.note) : '') + '</span></div>' +
          '<div class="cfg-hist__side"><time>' + e(_formatDateISOtoVN(c.date)) + '</time>' +
          '<button type="button" class="cfg-icon-btn" data-act="rm-contrib" data-id="' + e(g.id) + '" data-cid="' + e(c.id) + '" title="' + e(_gl_t('histRemove')) + '" aria-label="' + e(_gl_t('histRemove')) + '">' + GL_ICON_SVG.trash + '</button></div></div>';
      }).join('') : '<p class="cfg-muted">' + e(_gl_t('histEmpty')) + '</p>') + '</div>';
    }

    var confirming = _glUI.confirmDelete === g.id;
    var tools = archived
      ? '<button type="button" class="cfg-icon-btn" data-act="restore" data-id="' + e(g.id) + '" title="' + e(_gl_t('btnRestore')) + '" aria-label="' + e(_gl_t('btnRestore')) + '">' + GL_ICON_SVG.restore + '</button>'
      : '<button type="button" class="cfg-icon-btn" data-act="edit" data-id="' + e(g.id) + '" title="' + e(_gl_t('btnEdit')) + '" aria-label="' + e(_gl_t('btnEdit')) + '">' + GL_ICON_SVG.edit + '</button>' +
        '<button type="button" class="cfg-icon-btn" data-act="archive" data-id="' + e(g.id) + '" title="' + e(_gl_t('btnArchive')) + '" aria-label="' + e(_gl_t('btnArchive')) + '">' + GL_ICON_SVG.archive + '</button>';
    tools += '<button type="button" class="cfg-icon-btn cfg-icon-btn--danger' + (confirming ? ' is-confirm' : '') + '" data-act="delete" data-id="' + e(g.id) + '" title="' +
      e(confirming ? _gl_t('btnDeleteConfirm') : _gl_t('btnDelete')) + '" aria-label="' + e(confirming ? _gl_t('btnDeleteConfirm') : _gl_t('btnDelete')) + '">' + GL_ICON_SVG.trash +
      (confirming ? '<span>' + e(_gl_t('btnDeleteConfirm')) + '</span>' : '') + '</button>';

    return '<article class="cfg-card is-' + tone + (m.achieved ? ' is-achieved' : '') + (archived ? ' is-archived' : '') + '" data-id="' + e(g.id) + '">' +
      '<div class="cfg-card__top">' +
        '<div class="cfg-ring" role="img" aria-label="' + e(_gl_t('ariaProgress', { name: g.name, p: Math.round(m.pct) })) + '">' + _glRingSVG(m.pct) +
          '<span class="cfg-ring__icon">' + _glIconHTML(g.icon) + '</span></div>' +
        '<div class="cfg-card__title"><h5 title="' + e(g.name) + '">' + e(g.name) + '</h5>' +
          '<span class="cfg-badge is-' + tone + '">' + e(archived ? _gl_t('btnArchive') : _glStatusLabel(m.status)) + '</span></div>' +
        '<div class="cfg-card__tools">' + tools + '</div>' +
      '</div>' +
      '<div class="cfg-amounts"><strong>' + F(m.saved) + '</strong><span>/ ' + F(m.target) + '</span><em>' + Math.round(m.pct) + '%</em></div>' +
      '<div class="cfg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(m.pct) + '"><i style="width:' + m.pct.toFixed(1) + '%"></i>' + ticks + '</div>' +
      (m.achieved ? '' : '<div class="cfg-remaining">' + e(_gl_t('remaining', { v: F(m.remaining) })) + '</div>') +
      '<div class="cfg-rows">' + rows + '</div>' +
      (tip ? '<p class="cfg-tip is-' + tone + '">' + e(tip) + '</p>' : '') +
      '<div class="cfg-actions">' +
        (archived ? '' :
          '<button type="button" class="cfg-btn cfg-btn--primary" data-act="deposit" data-id="' + e(g.id) + '">' + GL_ICON_SVG.plus + '<span>' + e(_gl_t('btnDeposit')) + '</span></button>' +
          ((m.saved > 0) ? '<button type="button" class="cfg-btn" data-act="withdraw" data-id="' + e(g.id) + '"><span>' + e(_gl_t('btnWithdraw')) + '</span></button>' : '')) +
        '<button type="button" class="cfg-btn cfg-btn--ghost" data-act="history" data-id="' + e(g.id) + '" aria-expanded="' + expanded + '" aria-controls="cfg-hist-' + e(g.id) + '"><span>' + e(expanded ? _gl_t('btnHistoryHide') : _gl_t('btnHistory')) + '</span>' +
          '<span class="cfg-chev' + (expanded ? ' is-open' : '') + '">' + GL_ICON_SVG.chev + '</span></button>' +
      '</div>' + hist +
    '</article>';
  }

  function _glEmptyHTML() {
    var e = _escHtml, avg = _glAvgMonthlySpend();
    var emergency = avg > 0 ? Math.ceil((avg * 3) / 100000) * 100000 : 10000000;
    var tpl = [
      ['emergency', '🛟', _gl_t('tplEmergency'), avg > 0 ? _gl_t('tplEmergencyHint', { v: _formatCompactVND(emergency) }) : _formatCompactVND(emergency)],
      ['travel', '✈️', _gl_t('tplTravel'), _formatCompactVND(15000000)],
      ['gadget', '💻', _gl_t('tplGadget'), _formatCompactVND(25000000)]
    ].map(function (t) {
      return '<button type="button" class="cfg-tpl" data-act="tpl" data-tpl="' + t[0] + '"><span class="cfg-tpl__icon">' + t[1] + '</span><strong>' + e(t[2]) + '</strong><span>' + e(t[3]) + '</span></button>';
    }).join('');
    return '<div class="cfg-empty"><div class="cfg-empty__icon">🎯</div><strong>' + e(_gl_t('emptyTitle')) + '</strong><p>' + e(_gl_t('emptyBody')) + '</p><div class="cfg-tpls">' + tpl + '</div></div>';
  }

  function _renderGoals() {
    var root = _qs('#cfg-goals');
    if (!root) return;
    var e = _escHtml, F = _formatVNFull, C = _formatCompactVND;
    var all = _glEnsure();
    var active = all.filter(function (g) { return g.status !== 'archived'; });
    var archived = all.filter(function (g) { return g.status === 'archived'; });
    var open = active.filter(function (g) { return g.status !== 'achieved'; });

    var head =
      '<div class="cfg-head"><div class="cfg-titles"><h4 id="cfg-title">' + e(_gl_t('title')) + '</h4>' +
        '<p class="cfg-sub">' + e(open.length ? _gl_t('subActive', { n: open.length }) : _gl_t('subEmpty')) + '</p></div>' +
        '<button type="button" class="cfg-btn cfg-btn--primary" data-act="new">' + GL_ICON_SVG.plus + '<span>' + e(_gl_t('btnNew')) + '</span></button></div>';

    var body = '';
    if (!all.length) {
      body = _glEmptyHTML();
    } else {
      if (active.length) {
        var totSaved = 0, totTarget = 0, needSum = 0, monthAdded = 0, hasNeed = false;
        active.forEach(function (g) {
          var m = _glMetrics(g);
          totSaved += m.saved; totTarget += Number(g.target) || 0; monthAdded += m.thisMonth;
          if (m.needMonth !== null && !m.achieved) { needSum += m.needMonth; hasNeed = true; }
        });
        var pool = _calcSavingsBalance(), free = pool - totSaved;
        var over = totSaved > pool && pool >= 0 ? totSaved - pool : 0;
        var overallPct = totTarget > 0 ? Math.min(100, (totSaved / totTarget) * 100) : 0;
        body += '<div class="cfg-sum">' +
          '<div class="cfg-stat cfg-stat--main"><span class="cfg-label">' + e(_gl_t('sumSaved')) + '</span><strong class="cfg-stat__value">' + F(totSaved) + '</strong>' +
            '<div class="cfg-bar cfg-bar--thin"><i style="width:' + overallPct.toFixed(1) + '%"></i></div>' +
            '<span class="cfg-stat__sub">' + e(_gl_t('sumOf', { v: F(totTarget) })) + ' · ' + Math.round(overallPct) + '%</span></div>' +
          '<div class="cfg-stat' + (over ? ' is-warn' : '') + '"><span class="cfg-label">' + e(_gl_t('sumPool')) + '</span><strong class="cfg-stat__value">' + F(pool) + '</strong>' +
            '<span class="cfg-stat__sub">' + e(over ? _gl_t('sumPoolOver', { v: F(over) }) : _gl_t('sumPoolFree', { a: C(totSaved), f: C(Math.max(0, free)) })) + '</span></div>' +
          '<div class="cfg-stat"><span class="cfg-label">' + e(_gl_t('sumMonth')) + '</span><strong class="cfg-stat__value">' + F(monthAdded) + '</strong>' +
            '<span class="cfg-stat__sub">' + e(hasNeed ? _gl_t('sumMonthSub', { v: C(needSum) }) : _gl_t('sumMonthSubNone')) + '</span></div>' +
        '</div>';
        // Chưa hoàn thành trước, hoàn thành sau; trong nhóm: gần hạn trước
        var order = { overdue: 0, stalled: 1, behind: 2, 'new': 3, onTrack: 4, ahead: 5, open: 6, achieved: 7 };
        var sorted = active.slice().sort(function (a, b) {
          var ma = _glMetrics(a), mb = _glMetrics(b);
          if (order[ma.status] !== order[mb.status]) return order[ma.status] - order[mb.status];
          return (a.deadline || '9999').localeCompare(b.deadline || '9999');
        });
        body += '<div class="cfg-grid">' + sorted.map(_glCardHTML).join('') + '</div>';
      }
      if (archived.length) {
        body += '<button type="button" class="cfg-link" data-act="toggle-archived" aria-expanded="' + _glUI.showArchived + '">' +
          e(_glUI.showArchived ? _gl_t('archivedHide') : _gl_t('archivedShow', { n: archived.length })) + '</button>';
        if (_glUI.showArchived) body += '<div class="cfg-grid cfg-grid--archived">' + archived.map(_glCardHTML).join('') + '</div>';
      }
    }
    root.innerHTML = head + body;
  }

  // ─────────────────────────────────────────────────────────────
  //  Modal (dựng khi mở → luôn đúng ngôn ngữ hiện tại)
  // ─────────────────────────────────────────────────────────────

  function _glParseMoney(str) {
    var s = String(str || '').trim().toLowerCase().replace(/,/g, '.').replace(/\s+/g, '');
    if (!s) return 0;
    var mult = 1;
    if (/(tr|m)$/.test(s)) { mult = 1e6; s = s.replace(/(tr|m)$/, ''); }
    else if (/k$/.test(s)) { mult = 1e3; s = s.replace(/k$/, ''); }
    else if (/(ty|b)$/.test(s)) { mult = 1e9; s = s.replace(/(ty|b)$/, ''); }
    var n = parseFloat(s.replace(/[^0-9.]/g, ''));
    return isNaN(n) ? 0 : Math.round(n * mult);
  }

  /** Ô nhập tiền: gõ 5k / 2tr / 1.5m tự đổi thành số; chỉ giữ chữ số */
  function _glBindMoney(input, onChange) {
    if (!input) return;
    input.addEventListener('input', function () {
      var raw = this.value.toLowerCase();
      if (/(k|m|tr|b|ty)$/.test(raw) && /\d/.test(raw)) {
        var n = _glParseMoney(raw);
        if (n > 0) this.value = String(n);
      } else {
        this.value = this.value.replace(/[^0-9]/g, '');
      }
      if (onChange) onChange();
    });
  }

  function _glWalletBalance(w) { return w === 'bank' ? _calcBankBalance() : (w === 'cash' ? _calcCashBalance() : null); }

  function _glOverlay(inner, labelledBy) {
    return '<div class="hub-cf-overlay cfg-overlay" id="cfg-overlay" role="dialog" aria-modal="true" aria-labelledby="' + labelledBy + '" style="display:flex;">' +
      '<div class="hub-cf-modal hub-cf-debt-modal glass cfg-modal">' + inner + '</div></div>';
  }

  function _glOpenGoalModal(goalId, preset) {
    var root = _qs('#cfg-modal-root'); if (!root) return;
    var g = goalId ? _glFind(goalId) : null;
    if (goalId && !g) return;
    var e = _escHtml;
    var v = g ? { name: g.name, icon: g.icon, target: g.target, deadline: g.deadline } : (preset || {});
    _glUI.iconPick = _glNormIcon(v.icon) || GL_ICONS[0];
    var isCustomIcon = GL_ICONS.indexOf(_glUI.iconPick) < 0;
    var iconIsText = isCustomIcon && !_glIsImgIcon(_glUI.iconPick);
    _glUI.modal = { type: 'goal', id: goalId || null };
    _glUI.lastFocus = document.activeElement;

    var icons = GL_ICONS.map(function (ic) {
      return '<button type="button" class="cfg-emoji' + (ic === _glUI.iconPick ? ' is-active' : '') + '" data-icon="' + e(ic) + '" role="radio" aria-checked="' + (ic === _glUI.iconPick) + '">' + e(ic) + '</button>';
    }).join('');

    var inner =
      '<div class="hub-cf-modal-header"><h3 class="hub-cf-modal-title" id="cfg-m-title">' + e(g ? _gl_t('mEditTitle') : _gl_t('mNewTitle')) + '</h3>' +
        '<button type="button" class="hub-cf-modal-close" data-act="close-modal" aria-label="' + e(_gl_t('close')) + '">✕</button></div>' +
      '<div class="hub-cf-modal-body"><form id="cfg-goal-form" autocomplete="off" novalidate>' +
        '<div class="hub-cf-form-group"><label class="hub-cf-form-label" for="cfg-f-name">' + e(_gl_t('lblName')) + '</label>' +
          '<input type="text" id="cfg-f-name" class="hub-cf-form-input" maxlength="60" placeholder="' + e(_gl_t('phName')) + '" value="' + e(v.name || '') + '" aria-describedby="cfg-err-name" />' +
          '<p class="hub-cf-df-err" id="cfg-err-name" role="alert" hidden></p></div>' +
        '<div class="hub-cf-form-group"><span class="hub-cf-form-label" id="cfg-icon-label">' + e(_gl_t('lblIcon')) + '</span>' +
          '<div class="cfg-emojis" id="cfg-icons" role="radiogroup" aria-labelledby="cfg-icon-label">' + icons + '</div>' +
          '<button type="button" class="cfg-icon-more' + (isCustomIcon ? ' is-active' : '') + '" id="cfg-icon-more" aria-expanded="' + isCustomIcon + '" aria-controls="cfg-icon-custom">' +
            '<span class="cfg-ic-prev cfg-ic-prev--sm" id="cfg-icon-prev">' + (isCustomIcon ? _glIconHTML(_glUI.iconPick) : '＋') + '</span>' +
            '<span class="cfg-icon-more__text">' + e(_gl_t('icoCustom')) + '</span>' +
            '<span class="cfg-chev' + (isCustomIcon ? ' is-open' : '') + '" id="cfg-icon-chev">' + GL_ICON_SVG.chev + '</span></button>' +
          '<div class="cfg-icon-custom" id="cfg-icon-custom"' + (isCustomIcon ? '' : ' hidden') + '>' +
            '<div class="cfg-ic-row"><span class="cfg-ic-prev" id="cfg-icon-big" aria-hidden="true">' + _glIconHTML(_glUI.iconPick) + '</span>' +
              '<input type="text" id="cfg-icon-text" class="hub-cf-form-input cfg-ic-input" maxlength="16" autocomplete="off" placeholder="' + e(_gl_t('icoTextPh')) + '" aria-label="' + e(_gl_t('icoTextLbl')) + '" value="' + (iconIsText ? e(_glUI.iconPick) : '') + '" /></div>' +
            '<div class="cfg-ic-row cfg-ic-row--btns">' +
              '<button type="button" class="cfg-btn" id="cfg-icon-upload">' + e(_gl_t('icoUpload')) + '</button>' +
              '<button type="button" class="cfg-btn cfg-btn--ghost" id="cfg-icon-reset">' + e(_gl_t('icoReset')) + '</button>' +
              '<input type="file" id="cfg-icon-file" accept="image/*" hidden /></div>' +
            '<p class="hub-cf-df-err" id="cfg-err-icon" role="alert" hidden></p>' +
            '<div class="cfg-pal" id="cfg-icon-pal" role="group" aria-label="' + e(_gl_t('icoPalette')) + '">' +
              GL_ICONS_MORE.map(function (ic) { return '<button type="button" class="cfg-pal__btn" data-icon="' + e(ic) + '" aria-label="' + e(ic) + '">' + e(ic) + '</button>'; }).join('') + '</div>' +
            '<p class="hub-cf-form-hint">' + e(_gl_t('icoHint')) + '</p>' +
          '</div></div>' +
        '<div class="hub-cf-form-group"><div class="hub-cf-df-labelrow"><label class="hub-cf-form-label" for="cfg-f-target">' + e(_gl_t('lblTarget')) + '</label>' +
          '<span class="hub-cf-df-live" id="cfg-f-target-live" aria-live="polite"></span></div>' +
          '<div class="hub-cf-df-field"><input type="text" id="cfg-f-target" class="hub-cf-form-input hub-cf-amount-input" inputmode="numeric" placeholder="' + e(_gl_t('phAmount')) + '" value="' + (v.target ? String(v.target) : '') + '" aria-describedby="cfg-err-target" /><span class="hub-cf-df-suffix" aria-hidden="true">₫</span></div>' +
          '<div class="hub-cf-df-chips" id="cfg-target-chips" role="group"><button type="button" class="hub-cf-df-chip" data-add="1000000">+1M</button><button type="button" class="hub-cf-df-chip" data-add="5000000">+5M</button><button type="button" class="hub-cf-df-chip" data-add="10000000">+10M</button><button type="button" class="hub-cf-df-chip" data-add="50000000">+50M</button></div>' +
          '<p class="hub-cf-df-err" id="cfg-err-target" role="alert" hidden></p></div>' +
        '<div class="hub-cf-form-group"><label class="hub-cf-form-label" for="cfg-f-deadline">' + e(_gl_t('lblDeadlineOpt')) + '</label>' +
          '<input type="date" id="cfg-f-deadline" class="hub-cf-form-input hub-cf-date-input" value="' + e(v.deadline || '') + '" aria-describedby="cfg-err-deadline" />' +
          '<div class="hub-cf-df-chips" id="cfg-deadline-chips" role="group">' +
            '<button type="button" class="hub-cf-df-chip" data-months="3">' + e(_gl_t('chip3m')) + '</button><button type="button" class="hub-cf-df-chip" data-months="6">' + e(_gl_t('chip6m')) + '</button>' +
            '<button type="button" class="hub-cf-df-chip" data-months="12">' + e(_gl_t('chip1y')) + '</button><button type="button" class="hub-cf-df-chip" data-months="24">' + e(_gl_t('chip2y')) + '</button>' +
            '<button type="button" class="hub-cf-df-chip" data-months="0">' + e(_gl_t('chipNoDeadline')) + '</button></div>' +
          '<p class="hub-cf-df-err" id="cfg-err-deadline" role="alert" hidden></p></div>' +
        (g ? '' :
          '<div class="hub-cf-form-group"><div class="hub-cf-df-labelrow"><label class="hub-cf-form-label" for="cfg-f-initial">' + e(_gl_t('lblInitial')) + '</label><span class="hub-cf-df-live" id="cfg-f-initial-live" aria-live="polite"></span></div>' +
          '<div class="hub-cf-df-field"><input type="text" id="cfg-f-initial" class="hub-cf-form-input hub-cf-amount-input" inputmode="numeric" placeholder="0" aria-describedby="cfg-err-initial" /><span class="hub-cf-df-suffix" aria-hidden="true">₫</span></div>' +
          '<p class="hub-cf-form-hint">' + e(_gl_t('hintInitial')) + '</p><p class="hub-cf-df-err" id="cfg-err-initial" role="alert" hidden></p></div>') +
        '<div class="hub-cf-df-summary" id="cfg-f-summary" aria-live="polite"></div>' +
        '<div class="hub-cf-form-actions"><button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--cancel" data-act="close-modal">' + e(_gl_t('btnCancel')) + '</button>' +
          '<button type="submit" class="hub-cf-modal-btn hub-cf-modal-btn--save">' + e(g ? _gl_t('btnSave') : _gl_t('btnCreate')) + '</button></div>' +
      '</form></div>';

    root.innerHTML = _glOverlay(inner, 'cfg-m-title');
    _glWireGoalForm(g);
    _glRefreshGoalForm(g);
    setTimeout(function () { var el = _qs('#cfg-f-name'); if (el) el.focus(); }, 60);
  }

  function _glGoalFormValues() {
    var n = _qs('#cfg-f-name'), t = _qs('#cfg-f-target'), d = _qs('#cfg-f-deadline'), i = _qs('#cfg-f-initial');
    return {
      name: n ? n.value.trim() : '', icon: _glNormIcon(_glUI.iconPick) || GL_ICONS[0], target: t ? _glParseMoney(t.value) : 0,
      deadline: d ? d.value : '', initial: i ? _glParseMoney(i.value) : 0
    };
  }

  function _glRefreshGoalForm(g) {
    var f = _glGoalFormValues(), e = _escHtml;
    var tl = _qs('#cfg-f-target-live'); if (tl) tl.textContent = f.target > 0 ? _formatVNFull(f.target) : '';
    var il = _qs('#cfg-f-initial-live'); if (il) il.textContent = f.initial > 0 ? _formatVNFull(f.initial) : '';
    var sum = _qs('#cfg-f-summary'); if (!sum) return;
    var already = g ? Math.max(0, _glSaved(g)) : f.initial;
    var remaining = Math.max(0, f.target - already);
    if (!f.target) { sum.innerHTML = ''; return; }
    if (!f.deadline) { sum.innerHTML = '<span>' + e(_gl_t('sumNoDeadline')) + '</span>'; return; }
    var days = _dfDiffDays(_todayISO(), f.deadline);
    if (days === null || days <= 0) { sum.innerHTML = ''; return; }
    var months = Math.max(1, Math.round(days / GL_DAYS_PER_MONTH));
    var per = remaining / Math.max(days / GL_DAYS_PER_MONTH, 1);
    sum.innerHTML = '<span>' + e(_gl_t('sumNeed', { m: _formatVNFull(Math.ceil(per / 1000) * 1000), n: months })) + '</span>';
  }

  function _glWireGoalForm(g) {
    var form = _qs('#cfg-goal-form'); if (!form) return;
    var target = _qs('#cfg-f-target'), initial = _qs('#cfg-f-initial'), dl = _qs('#cfg-f-deadline'), name = _qs('#cfg-f-name');
    function refresh() { _glRefreshGoalForm(g); }
    _glBindMoney(target, function () { _glSetErr('target', ''); refresh(); });
    _glBindMoney(initial, function () { _glSetErr('initial', ''); refresh(); });
    if (name) name.addEventListener('input', function () { _glSetErr('name', ''); });
    if (dl) dl.addEventListener('change', function () { _glSetErr('deadline', ''); refresh(); });

    var tchips = _qs('#cfg-target-chips');
    if (tchips && target) tchips.addEventListener('click', function (ev) {
      var b = ev.target.closest('.hub-cf-df-chip'); if (!b) return;
      target.value = String((_glParseMoney(target.value) || 0) + (Number(b.getAttribute('data-add')) || 0));
      _glSetErr('target', ''); refresh();
    });
    var dchips = _qs('#cfg-deadline-chips');
    if (dchips && dl) dchips.addEventListener('click', function (ev) {
      var b = ev.target.closest('.hub-cf-df-chip'); if (!b) return;
      var mo = Number(b.getAttribute('data-months')) || 0;
      dl.value = mo ? _dfShift(_todayISO(), 0, mo) : '';
      _glSetErr('deadline', ''); refresh();
    });
    var icons = _qs('#cfg-icons');
    var icTxt = _qs('#cfg-icon-text'), icFile = _qs('#cfg-icon-file'), icPanel = _qs('#cfg-icon-custom'), icMore = _qs('#cfg-icon-more');
    // Cập nhật toàn bộ UI chọn icon theo giá trị hiện tại; keepText=true khi người dùng đang gõ trong ô nhập
    function setIcon(ic, keepText) {
      ic = _glNormIcon(ic) || GL_ICONS[0];
      _glUI.iconPick = ic;
      var custom = GL_ICONS.indexOf(ic) < 0;
      if (icons) Array.prototype.forEach.call(icons.querySelectorAll('.cfg-emoji'), function (x) {
        var on = x.getAttribute('data-icon') === ic; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', String(on));
      });
      var big = _qs('#cfg-icon-big'); if (big) big.innerHTML = _glIconHTML(ic);
      var prev = _qs('#cfg-icon-prev'); if (prev) prev.innerHTML = custom ? _glIconHTML(ic) : '＋';
      if (icMore) icMore.classList.toggle('is-active', custom);
      if (icTxt && !keepText) icTxt.value = (custom && !_glIsImgIcon(ic)) ? ic : '';
      _glSetErr('icon', '');
    }
    function togglePanel(open) {
      if (!icPanel || !icMore) return;
      var show = typeof open === 'boolean' ? open : icPanel.hidden;
      icPanel.hidden = !show;
      icMore.setAttribute('aria-expanded', String(show));
      var chev = _qs('#cfg-icon-chev'); if (chev) chev.classList.toggle('is-open', show);
    }
    if (icons) icons.addEventListener('click', function (ev) {
      var b = ev.target.closest('.cfg-emoji'); if (!b) return;
      setIcon(b.getAttribute('data-icon'));
    });
    if (icMore) icMore.addEventListener('click', function () { togglePanel(); if (!icPanel.hidden && icTxt) icTxt.focus(); });
    var pal = _qs('#cfg-icon-pal');
    if (pal) pal.addEventListener('click', function (ev) {
      var b = ev.target.closest('.cfg-pal__btn'); if (!b) return;
      setIcon(b.getAttribute('data-icon'));
    });
    if (icTxt) {
      icTxt.addEventListener('input', function () {
        var v = _glNormIcon(icTxt.value);
        if (v) setIcon(v, true); else setIcon(GL_ICONS[0], true);
      });
      icTxt.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') ev.preventDefault(); });
    }
    var upBtn = _qs('#cfg-icon-upload');
    if (upBtn && icFile) {
      upBtn.addEventListener('click', function () { icFile.click(); });
      icFile.addEventListener('change', function () {
        var file = icFile.files && icFile.files[0]; icFile.value = '';
        if (!file) return;
        _glImageToIcon(file).then(function (data) { setIcon(data); }, function (err) {
          var k = err && err.message === 'type' ? 'icoErrType' : (err && err.message === 'size' ? 'icoErrSize' : 'icoErrRead');
          _glSetErr('icon', _gl_t(k));
        });
      });
    }
    var rsBtn = _qs('#cfg-icon-reset');
    if (rsBtn) rsBtn.addEventListener('click', function () { setIcon(GL_ICONS[0]); });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = _glGoalFormValues(), bad = null;
      ['name', 'target', 'deadline', 'initial'].forEach(function (k) { _glSetErr(k, ''); });
      if (!f.name) { _glSetErr('name', _gl_t('errName')); bad = bad || '#cfg-f-name'; }
      if (!(f.target > 0)) { _glSetErr('target', _gl_t('errTarget')); bad = bad || '#cfg-f-target'; }
      if (f.deadline && f.deadline <= _todayISO()) { _glSetErr('deadline', _gl_t('errDeadline')); bad = bad || '#cfg-f-deadline'; }
      if (!g && f.initial > f.target && f.target > 0) { _glSetErr('initial', _gl_t('errInitial')); bad = bad || '#cfg-f-initial'; }
      if (bad) { var el = _qs(bad); if (el) el.focus(); return; }
      _glCloseModal();
      if (g) _glUpdateGoal(g.id, f); else _glCreateGoal(f);
    });
  }

  function _glSetErr(key, msg) {
    var p = _qs('#cfg-err-' + key); if (p) { p.textContent = msg || ''; p.hidden = !msg; }
    var map = { name: '#cfg-f-name', target: '#cfg-f-target', deadline: '#cfg-f-deadline', initial: '#cfg-f-initial', amount: '#cfg-c-amount', date: '#cfg-c-date' };
    var inp = _qs(map[key]);
    if (inp) { if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
  }

  function _glOpenContribModal(goalId, kind) {
    var root = _qs('#cfg-modal-root'); if (!root) return;
    var g = _glFind(goalId); if (!g) return;
    var e = _escHtml, m = _glMetrics(g);
    var isW = kind === 'withdraw';
    _glUI.modal = { type: 'contrib', id: goalId, kind: kind };
    _glUI.cWallet = isW ? 'none' : 'bank';
    _glUI.lastFocus = document.activeElement;

    var suggest = (!isW && m.needMonth !== null && !m.short) ? Math.max(0, Math.round(m.needMonth - m.thisMonth)) : 0;
    var chips = '<button type="button" class="hub-cf-df-chip" data-add="500000">+500K</button><button type="button" class="hub-cf-df-chip" data-add="1000000">+1M</button><button type="button" class="hub-cf-df-chip" data-add="5000000">+5M</button>' +
      (suggest > 0 ? '<button type="button" class="hub-cf-df-chip cfg-chip-suggest" data-set="' + suggest + '">' + e(_gl_t('chipSuggest', { v: _formatCompactVND(suggest) })) + '</button>' : '') +
      (isW ? '<button type="button" class="hub-cf-df-chip" data-set="' + Math.round(m.saved) + '">Max</button>' : '');

    var opts = [['bank', _gl_t('optBank')], ['cash', _gl_t('optCash')], ['none', _gl_t(isW ? 'optNoneWithdraw' : 'optNoneDeposit')]].map(function (o) {
      var bal = _glWalletBalance(o[0]);
      return '<button type="button" class="cfg-opt' + (o[0] === _glUI.cWallet ? ' is-active' : '') + '" role="radio" aria-checked="' + (o[0] === _glUI.cWallet) + '" data-wallet="' + o[0] + '">' +
        '<strong>' + e(o[1]) + '</strong>' + (bal !== null ? '<span' + (bal < 0 ? ' class="is-neg"' : '') + '>' + e((bal < 0 ? '−' : '') + _formatCompactVND(bal)) + '</span>' : '') + '</button>';
    }).join('');

    var inner =
      '<div class="hub-cf-modal-header"><h3 class="hub-cf-modal-title" id="cfg-m-title"><span class="cfg-title-ico">' + _glIconHTML(g.icon) + '</span> ' + e(_gl_t(isW ? 'cWithdrawTitle' : 'cDepositTitle', { name: g.name })) + '</h3>' +
        '<button type="button" class="hub-cf-modal-close" data-act="close-modal" aria-label="' + e(_gl_t('close')) + '">✕</button></div>' +
      '<div class="hub-cf-modal-body"><form id="cfg-contrib-form" autocomplete="off" novalidate>' +
        '<div class="hub-cf-form-group"><div class="hub-cf-df-labelrow"><label class="hub-cf-form-label" for="cfg-c-amount">' + e(_gl_t('lblAmount')) + '</label><span class="hub-cf-df-live" id="cfg-c-amount-live" aria-live="polite"></span></div>' +
          '<div class="hub-cf-df-field"><input type="text" id="cfg-c-amount" class="hub-cf-form-input hub-cf-amount-input" inputmode="numeric" placeholder="' + e(_gl_t('phAmount')) + '" aria-describedby="cfg-err-amount" /><span class="hub-cf-df-suffix" aria-hidden="true">₫</span></div>' +
          '<div class="hub-cf-df-chips" id="cfg-c-chips" role="group">' + chips + '</div>' +
          '<p class="hub-cf-df-err" id="cfg-err-amount" role="alert" hidden></p></div>' +
        '<div class="hub-cf-form-group"><span class="hub-cf-form-label" id="cfg-c-wallet-label">' + e(_gl_t(isW ? 'lblTo' : 'lblFrom')) + '</span>' +
          '<div class="cfg-opts" id="cfg-c-wallets" role="radiogroup" aria-labelledby="cfg-c-wallet-label">' + opts + '</div>' +
          '<p class="hub-cf-df-wallet" id="cfg-c-walletnote" aria-live="polite"></p></div>' +
        '<div class="hub-cf-form-grid"><div class="hub-cf-form-group"><label class="hub-cf-form-label" for="cfg-c-date">' + e(_gl_t('lblDate')) + '</label>' +
          '<input type="date" id="cfg-c-date" class="hub-cf-form-input hub-cf-date-input" value="' + _todayISO() + '" aria-describedby="cfg-err-date" /><p class="hub-cf-df-err" id="cfg-err-date" role="alert" hidden></p></div>' +
          '<div class="hub-cf-form-group"><label class="hub-cf-form-label" for="cfg-c-note">' + e(_gl_t('lblNote')) + '</label>' +
          '<input type="text" id="cfg-c-note" class="hub-cf-form-input" maxlength="80" /></div></div>' +
        '<div class="hub-cf-df-summary" id="cfg-c-preview" aria-live="polite"></div>' +
        '<div class="hub-cf-form-actions"><button type="button" class="hub-cf-modal-btn hub-cf-modal-btn--cancel" data-act="close-modal">' + e(_gl_t('btnCancel')) + '</button>' +
          '<button type="submit" class="hub-cf-modal-btn hub-cf-modal-btn--save">' + e(_gl_t(isW ? 'btnSaveWithdraw' : 'btnSaveDeposit')) + '</button></div>' +
      '</form></div>';

    root.innerHTML = _glOverlay(inner, 'cfg-m-title');
    _glWireContribForm(g, kind);
    _glRefreshContribForm(g, kind);
    setTimeout(function () { var el = _qs('#cfg-c-amount'); if (el) el.focus(); }, 60);
  }

  function _glRefreshContribForm(g, kind) {
    var e = _escHtml, isW = kind === 'withdraw';
    var amtEl = _qs('#cfg-c-amount'), amount = amtEl ? _glParseMoney(amtEl.value) : 0;
    var live = _qs('#cfg-c-amount-live'); if (live) live.textContent = amount > 0 ? _formatVNFull(amount) : '';
    var w = _glUI.cWallet, saved = Math.max(0, _glSaved(g)), target = Number(g.target) || 0;

    var note = _qs('#cfg-c-walletnote');
    if (note) {
      var html = '', low = false;
      if (w === 'none') html = _gl_t(isW ? 'hintNoneWithdraw' : 'hintNoneDeposit');
      else {
        var bal = _glWalletBalance(w);
        html = _gl_t('walletBal', { w: _glWalletName(w), v: _formatVNFull(bal) }) + ' · ' + _gl_t(isW ? 'hintTransferWithdraw' : 'hintTransferDeposit', { w: _glWalletName(w) });
        if (!isW && amount > bal) { low = true; html = _gl_t('walletLow', { w: _glWalletName(w), v: _formatVNFull(bal) }); }
      }
      note.textContent = html;
      note.classList.toggle('is-low', low);
    }

    var pv = _qs('#cfg-c-preview');
    if (pv) {
      if (!(amount > 0)) pv.innerHTML = '';
      else {
        var after = Math.max(0, saved + (isW ? -amount : amount));
        var pct = target > 0 ? Math.min(100, after / target * 100) : 0;
        pv.innerHTML = '<span>' + e(after >= target && !isW ? _gl_t('prevDone') : _gl_t('prevAfter', { s: _formatVNFull(after), t: _formatVNFull(target), p: Math.round(pct) })) + '</span>';
      }
    }
  }

  function _glWireContribForm(g, kind) {
    var form = _qs('#cfg-contrib-form'); if (!form) return;
    var isW = kind === 'withdraw';
    var amtEl = _qs('#cfg-c-amount');
    _glBindMoney(amtEl, function () { _glSetErr('amount', ''); _glRefreshContribForm(g, kind); });

    var chips = _qs('#cfg-c-chips');
    if (chips && amtEl) chips.addEventListener('click', function (ev) {
      var b = ev.target.closest('.hub-cf-df-chip'); if (!b) return;
      if (b.hasAttribute('data-set')) amtEl.value = String(Number(b.getAttribute('data-set')) || 0);
      else amtEl.value = String((_glParseMoney(amtEl.value) || 0) + (Number(b.getAttribute('data-add')) || 0));
      _glSetErr('amount', ''); _glRefreshContribForm(g, kind);
    });

    var wallets = _qs('#cfg-c-wallets');
    if (wallets) wallets.addEventListener('click', function (ev) {
      var b = ev.target.closest('.cfg-opt'); if (!b) return;
      _glUI.cWallet = b.getAttribute('data-wallet');
      Array.prototype.forEach.call(wallets.querySelectorAll('.cfg-opt'), function (x) {
        var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', String(on));
      });
      _glRefreshContribForm(g, kind);
    });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var amount = _glParseMoney(amtEl.value), date = (_qs('#cfg-c-date') || {}).value, note = ((_qs('#cfg-c-note') || {}).value || '').trim();
      var saved = Math.max(0, _glSaved(g)), bad = null;
      _glSetErr('amount', ''); _glSetErr('date', '');
      if (!(amount > 0)) { _glSetErr('amount', _gl_t('errAmount')); bad = '#cfg-c-amount'; }
      else if (isW && amount > saved) { _glSetErr('amount', _gl_t('errWithdrawMax', { v: _formatVNFull(saved) })); bad = '#cfg-c-amount'; }
      if (!_dfParseISO(date)) { _glSetErr('date', _gl_t('errDate')); bad = bad || '#cfg-c-date'; }
      if (bad) { var el = _qs(bad); if (el) el.focus(); return; }
      _glCloseModal();
      _glContribute(g.id, { kind: kind, amount: amount, wallet: _glUI.cWallet, date: date, note: note });
    });
  }

  function _glCloseModal() {
    var root = _qs('#cfg-modal-root');
    if (root) root.innerHTML = '';
    _glUI.modal = null;
    var f = _glUI.lastFocus;
    _glUI.lastFocus = null;
    if (f && typeof f.focus === 'function' && document.contains(f)) { try { f.focus(); } catch (_) {} }
  }

  // ─────────────────────────────────────────────────────────────
  //  Sự kiện (delegation)
  // ─────────────────────────────────────────────────────────────

  function _glTemplate(key) {
    var avg = _glAvgMonthlySpend();
    var emergency = avg > 0 ? Math.ceil((avg * 3) / 100000) * 100000 : 10000000;
    var presets = {
      emergency: { name: _gl_t('tplEmergency'), icon: '💰', target: emergency, deadline: _dfShift(_todayISO(), 0, 12) },
      travel:    { name: _gl_t('tplTravel'),    icon: '✈️', target: 15000000, deadline: _dfShift(_todayISO(), 0, 6) },
      gadget:    { name: _gl_t('tplGadget'),    icon: '💻', target: 25000000, deadline: _dfShift(_todayISO(), 0, 9) }
    };
    return presets[key] || null;
  }

  function _bindGoalEvents() {
    var root = _qs('#cfg-goals'), modal = _qs('#cfg-modal-root');

    if (root && !root.dataset.bound) {
      root.dataset.bound = '1';
      root.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
        var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
        if (act !== 'delete') _glUI.confirmDelete = null;
        switch (act) {
          case 'new': _glOpenGoalModal(null, null); break;
          case 'tpl': _glOpenGoalModal(null, _glTemplate(b.getAttribute('data-tpl'))); break;
          case 'edit': _glOpenGoalModal(id, null); break;
          case 'deposit': _glOpenContribModal(id, 'deposit'); break;
          case 'withdraw': _glOpenContribModal(id, 'withdraw'); break;
          case 'history': _glUI.expanded[id] = !_glUI.expanded[id]; _renderGoals(); break;
          case 'archive': _glSetArchived(id, true); break;
          case 'restore': _glSetArchived(id, false); break;
          case 'toggle-archived': _glUI.showArchived = !_glUI.showArchived; _renderGoals(); break;
          case 'rm-contrib': _glRemoveContrib(id, b.getAttribute('data-cid')); break;
          case 'delete':
            if (_glUI.confirmDelete === id) { _glDeleteGoal(id); }
            else {
              _glUI.confirmDelete = id; _renderGoals();
              setTimeout(function () { if (_glUI.confirmDelete === id) { _glUI.confirmDelete = null; _renderGoals(); } }, 4000);
            }
            break;
        }
      });
    }

    if (modal && !modal.dataset.bound) {
      modal.dataset.bound = '1';
      modal.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-act="close-modal"]')) { _glCloseModal(); return; }
        if (ev.target.id === 'cfg-overlay') _glCloseModal();
      });
    }

    if (!_glEscBound) {
      _glEscBound = true;
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && _glUI.modal) _glCloseModal();
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════

  // ══════════════════════════════════════════════════════════════
  // DEBT EVENT BINDING & MODAL HANDLERS
  // ══════════════════════════════════════════════════════════════

  function _bindDebtEvents() {
    // Add Debt button
    var addBtn = _qs('#hub-cf-btn-add-debt');
    if (addBtn) {
      addBtn.addEventListener('click', _openDebtModal);
    }

    // History toggle - now opens modal
    var historyToggle = _qs('#hub-cf-debt-history-toggle');
    if (historyToggle) {
      historyToggle.addEventListener('click', _openDebtHistoryModal);
    }

    // Modal close (Add Debt modal)
    var closeBtn = _qs('#hub-cf-debt-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', _closeDebtModal);

    // Modal cancel (Add Debt modal)
    var cancelBtn = _qs('#hub-cf-debt-btn-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', _closeDebtModal);

    // Overlay backdrop (Add Debt modal)
    var overlay = _qs('#hub-cf-debt-overlay');
    if (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) _closeDebtModal();
      });
    }

    // Form submit (Add Debt modal)
    var form = _qs('#hub-cf-debt-form');
    if (form) {
      form.addEventListener('submit', _handleDebtFormSubmit);
    }

    // History modal close
    var historyCloseBtn = _qs('#hub-cf-debt-history-modal-close');
    if (historyCloseBtn) historyCloseBtn.addEventListener('click', _closeDebtHistoryModal);

    // History modal overlay backdrop
    var historyOverlay = _qs('#hub-cf-debt-history-overlay');
    if (historyOverlay) {
      historyOverlay.addEventListener('click', function (e) {
        if (e.target === historyOverlay) _closeDebtHistoryModal();
      });
    }

    // ═══ DEBT RECOVERY MODAL EVENTS ═══
    // Modal close (Recovery modal)
    var recoveryCloseBtn = _qs('#hub-cf-debt-recovery-modal-close');
    if (recoveryCloseBtn) recoveryCloseBtn.addEventListener('click', _closeDebtRecoveryModal);

    // Modal cancel (Recovery modal)
    var recoveryCancelBtn = _qs('#hub-cf-debt-recovery-btn-cancel');
    if (recoveryCancelBtn) recoveryCancelBtn.addEventListener('click', _closeDebtRecoveryModal);

    // Overlay backdrop (Recovery modal)
    var recoveryOverlay = _qs('#hub-cf-debt-recovery-overlay');
    if (recoveryOverlay) {
      recoveryOverlay.addEventListener('click', function (e) {
        if (e.target === recoveryOverlay) _closeDebtRecoveryModal();
      });
    }

    // Confirm button (Recovery modal) - reads selected source and executes recovery
    var recoveryConfirmBtn = _qs('#hub-cf-debt-recovery-btn-confirm');
    if (recoveryConfirmBtn) {
      recoveryConfirmBtn.addEventListener('click', function () {
        var selectEl = _qs('#debt-recovery-source');
        if (selectEl) {
          var targetSource = selectEl.value;
          _executeDebtRecovery(targetSource);
          _closeDebtRecoveryModal();
        }
      });
    }

    // Tiền lãi khi thu hồi: cập nhật tổng ngay khi gõ
    var recInterest = _qs('#debt-recovery-interest');
    if (recInterest) recInterest.addEventListener('input', function () {
      this.value = this.value.replace(/[^0-9]/g, '');
      _updateRecoveryTotal();
    });

    // Xem trước tiền lãi khi nhập khoản vay
    ['#hub-cf-debt-amount', '#hub-cf-debt-interest', '#hub-cf-debt-interest-type'].forEach(function (sel) {
      var el = _qs(sel);
      if (el) { el.addEventListener('input', _updateInterestPreview); el.addEventListener('change', _updateInterestPreview); }
    });
    var interestInput = _qs('#hub-cf-debt-interest');
    if (interestInput) interestInput.addEventListener('input', function () {
      this.value = this.value.replace(/[^0-9.]/g, '');
    });

    // Event delegation for Paid History Modal delete buttons (static parent, bound once)
    _bindDebtHistoryModalDelegation();

    // Shorthand logic for debt amount input
    function applyShorthandLogic(inputId) {
      var input = _qs(inputId);
      if (!input) return;
      input.addEventListener('input', function(e) {
        var val = this.value.toLowerCase();
        if (val.endsWith('k')) {
          var num = parseFloat(val.replace('k', ''));
          if (!isNaN(num)) this.value = num * 1000;
        } else if (val.endsWith('m')) {
          var num = parseFloat(val.replace('m', ''));
          if (!isNaN(num)) this.value = num * 1000000;
        } else {
          // Strip out any non-numeric characters EXCEPT dot (for decimals before shorthand)
          this.value = this.value.replace(/[^0-9.]/g, '');
        }
      });
    }
    applyShorthandLogic('#hub-cf-debt-amount');
    _bindDebtFormExtras();
  }

  function _readDebtInterest() {
    var iv = _qs('#hub-cf-debt-interest'), it = _qs('#hub-cf-debt-interest-type'), am = _qs('#hub-cf-debt-amount');
    var type = it ? it.value : 'pct';
    var value = iv ? Number(iv.value) || 0 : 0;
    var amount = am ? Number(am.value) || 0 : 0;
    return { type: type, value: value, amount: _calcInterest(amount, type, value), principal: amount };
  }

  function _updateInterestPreview() {
    _dfRefresh();   // xem trước lãi + tóm tắt + số dư ví + thời hạn (Debt form v3)
  }

  // ══════════════════════════════════════════
  // DEBT FORM v3 — kiểm tra tại chỗ, chọn nhanh, tóm tắt trực tiếp
  // ══════════════════════════════════════════
  var _dfLastBorrowed = '';
  var _DF_FIELDS = { debtor: '#hub-cf-debt-debtor', amount: '#hub-cf-debt-amount', dates: '#hub-cf-debt-expected-return' };

  function _dfParseISO(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function _dfToISO(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  /** Cộng ngày/tháng vào ISO date (tháng ngắn thì lùi về ngày cuối tháng, vd 31/01 + 1 tháng = 28/02) */
  function _dfShift(iso, days, months) {
    var d = _dfParseISO(iso) || _dfParseISO(_todayISO());
    if (months) {
      var day = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + months);
      d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    }
    if (days) d.setDate(d.getDate() + days);
    return _dfToISO(d);
  }
  function _dfDiffDays(aIso, bIso) {
    var a = _dfParseISO(aIso), b = _dfParseISO(bIso);
    return (a && b) ? Math.round((b - a) / 86400000) : null;
  }

  /** Số dư khả dụng của ví dùng để cho vay (khi sửa: cộng lại số tiền khoản này đã trừ trước đó) */
  function _dfAvailable(source) {
    if (source !== 'bank' && source !== 'cash') return null;
    var bal = source === 'bank' ? _calcBankBalance() : _calcCashBalance();
    if (_editingDebtId && _data && Array.isArray(_data.debts)) {
      var old = _data.debts.find(function (d) { return d.id === _editingDebtId; });
      if (old && old.lendTxId && old.lendSource === source) bal += Number(old.amount) || 0;
    }
    return bal;
  }

  function _dfSetErr(key, msg) {
    var p = _qs('#hub-cf-debt-err-' + key), inp = _qs(_DF_FIELDS[key]);
    if (p) { p.textContent = msg || ''; p.hidden = !msg; }
    if (inp) { if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
  }

  function _dfValidate() {
    var first = null;
    ['debtor', 'amount', 'dates'].forEach(function (k) { _dfSetErr(k, ''); });
    var debtor = _qs('#hub-cf-debt-debtor'), amount = _qs('#hub-cf-debt-amount');
    var db = _qs('#hub-cf-debt-date-borrowed'), er = _qs('#hub-cf-debt-expected-return');
    function fail(key, msgKey, sel) { _dfSetErr(key, _pd_t(msgKey)); if (!first) first = sel; }
    if (!debtor || !debtor.value.trim()) fail('debtor', 'dfErrDebtor', '#hub-cf-debt-debtor');
    if (!amount || !(Number(amount.value) > 0)) fail('amount', 'dfErrAmount', '#hub-cf-debt-amount');
    if (!db || !db.value) fail('dates', 'dfErrDateBorrowed', '#hub-cf-debt-date-borrowed');
    else if (!er || !er.value) fail('dates', 'dfErrDateReturn', '#hub-cf-debt-expected-return');
    else if (er.value < db.value) fail('dates', 'dfErrDateOrder', '#hub-cf-debt-expected-return');
    if (first) _showInput(first);
    return !first;
  }

  /** Vẽ lại mọi phần "sống" của form: số tiền, ví, lãi, thời hạn, tóm tắt */
  function _dfRefresh() {
    var amountEl = _qs('#hub-cf-debt-amount');
    if (!amountEl) return;
    var amount = Number(amountEl.value) || 0;
    var fmt = _formatVNFull, esc = _escHtml;

    var live = _qs('#hub-cf-debt-amount-live');
    if (live) live.textContent = amount > 0 ? '= ' + fmt(amount) : '';

    // Loại lãi: nút chọn + đơn vị theo ô nhập
    var typeSel = _qs('#hub-cf-debt-interest-type'), type = typeSel ? typeSel.value : 'pct';
    Array.prototype.forEach.call(document.querySelectorAll('#hub-cf-debt-interest-seg .hub-cf-df-seg-btn'), function (b) {
      b.setAttribute('aria-checked', b.getAttribute('data-type') === type ? 'true' : 'false');
    });
    var unit = _qs('#hub-cf-debt-interest-unit'); if (unit) unit.textContent = type === 'pct' ? '%' : '₫';
    var interest = _readDebtInterest();
    var prev = _qs('#hub-cf-debt-interest-preview');
    if (prev) prev.textContent = interest.amount > 0 ? _pd_t('dfInterestIs').replace('{interest}', fmt(interest.amount)) : '';

    // Ví bị trừ
    var srcEl = _qs('#hub-cf-debt-lend-source'), source = srcEl ? srcEl.value : 'none';
    var wn = _qs('#hub-cf-debt-wallet-note');
    if (wn) {
      var avail = _dfAvailable(source);
      if (avail === null) {
        wn.className = 'hub-cf-df-wallet';
        wn.textContent = _pd_t('dfWalletNone');
      } else {
        var left = avail - amount, warn = amount > 0 && left < 0;
        wn.className = 'hub-cf-df-wallet' + (warn ? ' is-warn' : '');
        wn.innerHTML = '<span>' + esc(_pd_t('dfAvailable')) + ' <strong>' + esc(fmt(avail)) + '</strong></span>' +
          (amount > 0 ? '<span>' + (warn ? esc(_pd_t('dfShort').replace('{n}', fmt(-left))) : esc(_pd_t('dfLeft')) + ' <strong>' + esc(fmt(left)) + '</strong>') + '</span>' : '');
      }
    }

    // Thời hạn
    var db = _qs('#hub-cf-debt-date-borrowed'), er = _qs('#hub-cf-debt-expected-return');
    if (db && er && db.value) er.min = db.value;
    var days = (db && er) ? _dfDiffDays(db.value, er.value) : null;
    var term = _qs('#hub-cf-debt-term');
    if (term) term.textContent = (days === null || days < 0) ? '' : (days === 0 ? _pd_t('dfTermSame') : _pd_t('dfTerm').replace('{n}', days));
    var base = (db && db.value) || _todayISO();
    Array.prototype.forEach.call(document.querySelectorAll('#hub-cf-debt-due-chips .hub-cf-df-chip'), function (c) {
      var d = +c.getAttribute('data-days') || 0, m = +c.getAttribute('data-months') || 0;
      c.textContent = m === 1 ? _pd_t('dfChipMonth') : (m ? _pd_t('dfChipMonths').replace('{n}', m) : _pd_t('dfChipDays').replace('{n}', d));
      c.classList.toggle('is-active', !!(er && er.value) && _dfShift(base, d, m) === er.value);
    });

    // Tóm tắt
    var sum = _qs('#hub-cf-debt-summary');
    if (sum) {
      if (amount <= 0) {
        sum.innerHTML = '<p class="hub-cf-df-sum-title">' + esc(_pd_t('dfSumTitle')) + '</p><p class="hub-cf-df-sum-empty">' + esc(_pd_t('dfSumEmpty')) + '</p>';
      } else {
        var dueTxt = (er && er.value) ? _formatDateISOtoVN(er.value) + (days !== null && days >= 0 ? ' · ' + _pd_t('dlDaysUnit').replace('{n}', days) : '') : '—';
        sum.innerHTML = '<p class="hub-cf-df-sum-title">' + esc(_pd_t('dfSumTitle')) + '</p>' +
          '<div class="hub-cf-df-sum-grid">' +
            '<div class="hub-cf-df-sum-item"><span class="hub-cf-df-sum-k">' + esc(_pd_t('dfSumPrincipal')) + '</span><span class="hub-cf-df-sum-v">' + esc(fmt(amount)) + '</span></div>' +
            '<div class="hub-cf-df-sum-item"><span class="hub-cf-df-sum-k">' + esc(_pd_t('dfSumInterest')) + '</span><span class="hub-cf-df-sum-v">' + (interest.amount > 0 ? '+' + esc(fmt(interest.amount)) : '—') + '</span></div>' +
            '<div class="hub-cf-df-sum-item hub-cf-df-sum-item--total"><span class="hub-cf-df-sum-k">' + esc(_pd_t('dfSumTotal')) + '</span><span class="hub-cf-df-sum-v">' + esc(fmt(amount + interest.amount)) + '</span></div>' +
            '<div class="hub-cf-df-sum-item"><span class="hub-cf-df-sum-k">' + esc(_pd_t('dfSumDue')) + '</span><span class="hub-cf-df-sum-v">' + esc(dueTxt) + '</span></div>' +
          '</div>';
      }
    }
  }

  /** Chạy mỗi lần mở modal (thêm hoặc sửa), SAU khi đã điền giá trị vào form */
  function _dfInitForm() {
    ['debtor', 'amount', 'dates'].forEach(function (k) { _dfSetErr(k, ''); });
    var db = _qs('#hub-cf-debt-date-borrowed');
    _dfLastBorrowed = db ? db.value : '';
    var dl = _qs('#hub-cf-debt-debtor-list');
    if (dl) {
      var seen = {}, names = [];
      (_data && Array.isArray(_data.debts) ? _data.debts.slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }) : []).forEach(function (d) {
        var n = (d.debtorName || '').trim(), k = n.toLowerCase();
        if (n && !seen[k] && names.length < 30) { seen[k] = 1; names.push(n); }
      });
      dl.innerHTML = names.map(function (n) { return '<option value="' + _escapeAttr(n) + '"></option>'; }).join('');
    }
    var note = _qs('#hub-cf-debt-note'), cnt = _qs('#hub-cf-debt-note-count');
    if (cnt) cnt.textContent = (note ? note.value.length : 0) + '/200';
  }

  function _bindDebtFormExtras() {
    var form = _qs('#hub-cf-debt-form');
    if (!form || form.dataset.dfBound) return;
    form.dataset.dfBound = '1';
    var amountEl = _qs('#hub-cf-debt-amount'), debtorEl = _qs('#hub-cf-debt-debtor');
    var srcEl = _qs('#hub-cf-debt-lend-source'), typeSel = _qs('#hub-cf-debt-interest-type');
    var db = _qs('#hub-cf-debt-date-borrowed'), er = _qs('#hub-cf-debt-expected-return'), note = _qs('#hub-cf-debt-note');

    // Số tiền: chọn nhanh cộng dồn; gõ → xóa lỗi + vẽ lại (chạy sau bộ đổi 5k/1m)
    var amtChips = _qs('#hub-cf-debt-amount-chips');
    if (amtChips && amountEl) amtChips.addEventListener('click', function (e) {
      var b = e.target.closest('.hub-cf-df-chip');
      if (!b) return;
      amountEl.value = String((Number(amountEl.value) || 0) + (Number(b.getAttribute('data-add')) || 0));
      _dfSetErr('amount', '');
      _dfRefresh();
    });
    if (amountEl) amountEl.addEventListener('input', function () { _dfSetErr('amount', ''); _dfRefresh(); });
    if (debtorEl) debtorEl.addEventListener('input', function () { _dfSetErr('debtor', ''); });
    if (srcEl) srcEl.addEventListener('change', _dfRefresh);

    // Loại lãi: nút chọn đồng bộ với <select> gốc (mã cũ vẫn đọc select)
    var seg = _qs('#hub-cf-debt-interest-seg');
    if (seg && typeSel) seg.addEventListener('click', function (e) {
      var b = e.target.closest('.hub-cf-df-seg-btn');
      if (!b) return;
      typeSel.value = b.getAttribute('data-type');
      typeSel.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Ngày: đổi ngày mượn thì dời hạn trả giữ nguyên kỳ hạn
    if (db) db.addEventListener('change', function () {
      var delta = _dfDiffDays(_dfLastBorrowed, db.value);
      if (er && er.value && delta !== null && delta !== 0) er.value = _dfShift(er.value, delta, 0);
      _dfLastBorrowed = db.value;
      _dfSetErr('dates', '');
      _dfRefresh();
    });
    if (er) er.addEventListener('change', function () { _dfSetErr('dates', ''); _dfRefresh(); });
    var dueChips = _qs('#hub-cf-debt-due-chips');
    if (dueChips && er) dueChips.addEventListener('click', function (e) {
      var b = e.target.closest('.hub-cf-df-chip');
      if (!b) return;
      er.value = _dfShift((db && db.value) || _todayISO(), +b.getAttribute('data-days') || 0, +b.getAttribute('data-months') || 0);
      _dfSetErr('dates', '');
      _dfRefresh();
    });

    if (note) note.addEventListener('input', function () {
      var cnt = _qs('#hub-cf-debt-note-count');
      if (cnt) cnt.textContent = note.value.length + '/200';
    });
  }

  function _openDebtModal() {
    var overlay = _qs('#hub-cf-debt-overlay');
    if (!overlay) return;
    var form = _qs('#hub-cf-debt-form');
    if (form) form.reset();
    var today = _todayISO();
    var dateBorrowed = _qs('#hub-cf-debt-date-borrowed');
    var expectedReturn = _qs('#hub-cf-debt-expected-return');
    if (dateBorrowed) dateBorrowed.value = today;
    if (expectedReturn) expectedReturn.value = _dfShift(today, 30, 0);   // hạn mặc định: +30 ngày (thay vì đúng hôm nay)
    var ls = _qs('#hub-cf-debt-lend-source'); if (ls) ls.value = 'bank';
    var itp = _qs('#hub-cf-debt-interest-type'); if (itp) itp.value = 'pct';
    _dfInitForm();
    _updateInterestPreview();
    overlay.style.display = 'flex';
    setTimeout(function () {
      var debtorInput = _qs('#hub-cf-debt-debtor');
      if (debtorInput) debtorInput.focus();
    }, 150);

    // Enable keyboard navigation for debt form
    _enableKeyboardNavigation('#hub-cf-debt-form');
  }

  function _closeDebtModal() {
    var overlay = _qs('#hub-cf-debt-overlay');
    if (overlay) {
      overlay.style.display = 'none';
      _editingDebtId = null;
      const titleEl = _qs('#hub-cf-debt-overlay .hub-cf-modal-title');
      if (titleEl) titleEl.textContent = _pd_t('modalTitle');
      overlay.setAttribute('aria-label', _pd_t('modalTitle'));
    }
  }

  // ══════════════════════════════════════════
  // DEBT RECOVERY MODAL LOGIC
  // ══════════════════════════════════════════

  function _closeDebtRecoveryModal() {
    var overlay = _qs('#hub-cf-debt-recovery-overlay');
    if (overlay) {
      overlay.style.display = 'none';
      // Reset select to default
      var selectEl = _qs('#debt-recovery-source');
      if (selectEl) selectEl.value = 'bank';
      // Clear temp variable
      window.currentDebtRecoveryId = null;
    }
  }

  // Update debt modal title when language changes
  function _updateDebtModalTitle() {
    var overlay = _qs('#hub-cf-debt-overlay');
    if (overlay && overlay.style.display === 'flex') {
      var isEditing = _editingDebtId !== null;
      var titleEl = _qs('#hub-cf-debt-overlay .hub-cf-modal-title');
      if (titleEl) {
        titleEl.textContent = isEditing ? _pd_t('modalTitleEdit') : _pd_t('modalTitle');
      }
      overlay.setAttribute('aria-label', isEditing ? _pd_t('modalTitleEdit') : _pd_t('modalTitle'));
    }
  }

  // ══════════════════════════════════════════
  // EDIT DEBT MODAL LOGIC
  // ══════════════════════════════════════════

  function _openEditDebtModal(debtId) {
    const debt = _data.debts.find(d => d.id === debtId);
    if (!debt) return;

    _editingDebtId = debtId;

    var overlay = _qs('#hub-cf-debt-overlay');
    if (!overlay) return;

    // Reset form
    var form = _qs('#hub-cf-debt-form');
    if (form) form.reset();

    // Update modal title
    var titleEl = _qs('#hub-cf-debt-overlay .hub-cf-modal-title');
    var editTitle = _pd_t('modalTitleEdit') || 'Sửa Thông Tin Nợ';
    if (titleEl) {
      titleEl.textContent = editTitle;
    }
    overlay.setAttribute('aria-label', editTitle);

    // Populate fields
    var debtorInput = _qs('#hub-cf-debt-debtor');
    var amountInput = _qs('#hub-cf-debt-amount');
    var dateBorrowedInput = _qs('#hub-cf-debt-date-borrowed');
    var expectedReturnInput = _qs('#hub-cf-debt-expected-return');
    var noteInput = _qs('#hub-cf-debt-note');

    if (debtorInput) debtorInput.value = debt.debtorName || '';
    if (amountInput) amountInput.value = debt.amount || '';
    if (dateBorrowedInput) dateBorrowedInput.value = debt.dateBorrowed || '';
    if (expectedReturnInput) expectedReturnInput.value = debt.expectedReturnDate || '';
    if (noteInput) noteInput.value = debt.note || '';

    var lendSel = _qs('#hub-cf-debt-lend-source');
    if (lendSel) lendSel.value = (debt.lendSource === 'cash' || debt.lendSource === 'bank') ? debt.lendSource : 'none';
    var intType = _qs('#hub-cf-debt-interest-type');
    var intVal = _qs('#hub-cf-debt-interest');
    if (intType) intType.value = debt.interestType === 'fixed' ? 'fixed' : 'pct';
    if (intVal) intVal.value = Number(debt.interestValue) ? String(debt.interestValue) : (Number(debt.interestAmount) ? String(debt.interestAmount) : '');
    if (intType && !Number(debt.interestValue) && Number(debt.interestAmount)) intType.value = 'fixed';
    _dfInitForm();
    _updateInterestPreview();

    overlay.style.display = 'flex';
    setTimeout(function () {
      if (debtorInput) debtorInput.focus();
    }, 150);

    // Enable keyboard navigation for debt form
    _enableKeyboardNavigation('#hub-cf-debt-form');
  }

  function _handleDebtFormSubmit(e) {
    e.preventDefault();
    var debtorName = _qs('#hub-cf-debt-debtor');
    var amount = _qs('#hub-cf-debt-amount');
    var dateBorrowed = _qs('#hub-cf-debt-date-borrowed');
    var expectedReturn = _qs('#hub-cf-debt-expected-return');
    var note = _qs('#hub-cf-debt-note');

    if (!_dfValidate()) return;   // báo lỗi ngay tại ô nhập (không còn alert)

    var lendSourceEl = _qs('#hub-cf-debt-lend-source');
    var lendSource = lendSourceEl ? lendSourceEl.value : 'none';
    var intr = _readDebtInterest();

    if (_editingDebtId) {
      // EDIT MODE: Update existing debt
      var debtIndex = _data.debts.findIndex(d => d.id === _editingDebtId);
      if (debtIndex !== -1) {
        var old = _data.debts[debtIndex];
        var upd = {
          ...old,
          debtorName: debtorName.value.trim(),
          amount: Number(amount.value),
          dateBorrowed: dateBorrowed.value,
          expectedReturnDate: expectedReturn.value,
          note: note ? note.value.trim() : '',
          lendSource: lendSource,
          interestType: intr.type,
          interestValue: intr.value,
          interestAmount: intr.amount
        };
        // Đồng bộ giao dịch "Cho vay" đã trừ ví
        var lendIdx = old.lendTxId ? _data.transactions.findIndex(function (t) { return t.id === old.lendTxId; }) : -1;
        if (lendSource === 'none') {
          if (lendIdx !== -1) _data.transactions.splice(lendIdx, 1);   // bỏ trừ ví → hoàn tiền
          delete upd.lendTxId;
        } else if (lendIdx !== -1) {
          var ltx = _data.transactions[lendIdx];
          var mm = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(upd.dateBorrowed);
          ltx.amount = upd.amount;
          ltx.source = lendSource;
          ltx.desc = _pd_t('descLend') + upd.debtorName + (upd.note ? ' - ' + upd.note : '');
          if (mm) { ltx.year = +mm[1]; ltx.month = +mm[2]; ltx.day = +mm[3]; }
        } else {
          var ntx = _createLendTx(upd, lendSource);   // khoản cũ chưa trừ ví, nay chọn ví
          if (ntx) upd.lendTxId = ntx.id;
        }
        _data.debts[debtIndex] = upd;
        _renderAllViews();
        _updateChart();
      }
      _editingDebtId = null;
    } else {
      // CREATE MODE: Add new debt
      _addDebt(
        debtorName.value.trim(),
        Number(amount.value),
        dateBorrowed.value,
        expectedReturn.value,
        note ? note.value.trim() : '',
        { lendSource: lendSource, interestType: intr.type, interestValue: intr.value }
      );
    }

    _debouncedPersist();
    _closeDebtModal();
    _refreshDebtSummary();
    _refreshDebtLedger();

    // Reset modal title
    var titleEl = _qs('#hub-cf-debt-overlay .hub-cf-modal-title');
    if (titleEl) {
      titleEl.textContent = _pd_t('modalTitle');
    }
    var overlay = _qs('#hub-cf-debt-overlay');
    if (overlay) {
      overlay.setAttribute('aria-label', _pd_t('modalTitle'));
    }
  }

  // ============================================================
  //   XSS PREVENTION
  // ============================================================

  function _escHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function _escapeAttr(str) {
    if (!str) return '';
    return String(str).replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  // ============================================================
  //   REGISTER
  // ============================================================

  if (typeof app !== 'undefined') {
    app.register(module);
  }

  return module;
})();