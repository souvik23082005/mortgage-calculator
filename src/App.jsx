// App.jsx
import React, { useState, useEffect } from "react";
import "./App.css";

function Tooltip({ text }) {
  return <span className="tooltip" role="tooltip">{text}</span>;
}

function InputRow({ label, id, value, onChange, suffix, tooltip, type="text", placeholder="" }) {
  return (
    <div className="input-row">
      <label htmlFor={id}>
        {label} {tooltip && <span className="info">i<span className="sr-only">: info</span><Tooltip text={tooltip} /></span>}
      </label>
      <div className="input-wrap">
        <input
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={tooltip ? `${id}-tooltip` : undefined}
        />
        {suffix && <span className="suffix">{suffix}</span>}
      </div>
    </div>
  );
}

function Stepper({ step, setStep }) {
  const steps = ["Inputs", "Options", "Results"];
  return (
    <div className="stepper" role="tablist" aria-label="Calculator steps">
      {steps.map((s, i) => (
        <button
          key={s}
          className={`step ${i + 1 === step ? "active" : ""}`}
          onClick={() => setStep(i + 1)}
          aria-current={i + 1 === step ? "step" : undefined}
        >
          <span className="step-num">{i + 1}</span>
          <span className="step-label">{s}</span>
        </button>
      ))}
    </div>
  );
}

function Chart({ schedule }) {
  // schedule: [{monthIndex, principal, interest, balance}]
  if (!schedule || schedule.length === 0) return <div className="chart-placeholder">Chart will appear here after calculation</div>;

  // Show total breakdown bar and mini sparkline
  const totalPrincipal = schedule.reduce((s, r) => s + r.principal, 0);
  const totalInterest = schedule.reduce((s, r) => s + r.interest, 0);
  const total = totalPrincipal + totalInterest || 1;

  return (
    <div className="chart">
      <div className="chart-bar">
        <div className="bar principal" style={{ width: `${(totalPrincipal/total)*100}%` }} title={`Principal ${Math.round(totalPrincipal)}`} />
        <div className="bar interest" style={{ width: `${(totalInterest/total)*100}%` }} title={`Interest ${Math.round(totalInterest)}`} />
      </div>
      <div className="chart-info">
        <div>Principal: ₹{Math.round(totalPrincipal).toLocaleString()}</div>
        <div>Interest: ₹{Math.round(totalInterest).toLocaleString()}</div>
      </div>
      <div className="sparkline">
        {schedule.slice(0, 60).map((p, i) => (
          <div key={i} className="spark-bar" style={{ height: `${Math.min(100, (p.interest/Math.max(1,p.principal+p.interest))*200)}%` }} title={`Month ${i+1} — Interest ₹${Math.round(p.interest)}`} />
        ))}
      </div>
    </div>
  );
}

function ResultsPanel({ monthly, totals, schedule }) {
  if (!monthly) return <div className="results-empty">No results yet. Enter inputs and press Calculate.</div>;
  return (
    <div className="results">
      <h3>Summary</h3>
      <div className="result-row"><strong>Estimated monthly payment</strong><span>₹{monthly.toFixed(2)}</span></div>
      <div className="result-row"><strong>Total interest</strong><span>₹{Math.round(totals.totalInterest).toLocaleString()}</span></div>
      <div className="result-row"><strong>Total paid</strong><span>₹{Math.round(totals.totalPaid).toLocaleString()}</span></div>
      <Chart schedule={schedule} />
    </div>
  );
}

// Helper: mortgage calc
function mortgageSchedule({ loan, annualRate, years, frequency=12, extra=0 }) {
  // Return monthly payment and schedule
  const n = years * frequency;
  const r = (annualRate / 100) / frequency;
  if (r === 0) {
    const payment = loan / n + extra;
    const schedule = [];
    let bal = loan;
    for (let i = 0; i < n; i++) {
      const principal = loan / n;
      const interest = 0;
      bal -= principal;
      schedule.push({month: i+1, principal, interest, balance: Math.max(0, bal)});
    }
    const totals = { totalInterest: 0, totalPaid: loan + 0 };
    return { payment, schedule, totals };
  }
  const payment = (loan * r) / (1 - Math.pow(1 + r, -n)) + extra;
  let bal = loan;
  const schedule = [];
  let totalInterest = 0;
  for (let i = 0; i < n; i++) {
    const interest = bal * r;
    const principal = Math.min(bal, payment - interest);
    bal = Math.max(0, bal - principal);
    schedule.push({ month: i + 1, principal, interest, balance: bal });
    totalInterest += interest;
    if (bal <= 0) break;
  }
  const totals = { totalInterest, totalPaid: loan + totalInterest };
  return { payment, schedule, totals };
}

export default function App() {
  // inputs
  const [loan, setLoan] = useState("");
  const [years, setYears] = useState("20");
  const [rate, setRate] = useState("6.5");
  const [income, setIncome] = useState("");
  const [extra, setExtra] = useState("0");
  const [frequency, setFrequency] = useState(12);
  const [step, setStep] = useState(1);
  const [monthly, setMonthly] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // auto-load saved inputs
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("mc_inputs") || "{}");
      if (saved && Object.keys(saved).length) {
        setLoan(saved.loan ?? "");
        setYears(saved.years ?? "20");
        setRate(saved.rate ?? "6.5");
        setIncome(saved.income ?? "");
        setExtra(saved.extra ?? "0");
        setFrequency(saved.frequency ?? 12);
      }
    } catch(e) {}
  }, []);

  // auto-save inputs
  useEffect(() => {
    const toSave = { loan, years, rate, income, extra, frequency };
    localStorage.setItem("mc_inputs", JSON.stringify(toSave));
  }, [loan, years, rate, income, extra, frequency]);

  // calculate handler
  const calculate = () => {
    setError("");
    const loanNum = parseFloat(loan);
    const yearsNum = parseFloat(years);
    const rateNum = parseFloat(rate);
    const extraNum = parseFloat(extra || 0);

    if (isNaN(loanNum) || loanNum <= 0) return setError("Please enter a valid loan amount.");
    if (isNaN(yearsNum) || yearsNum <= 0) return setError("Please enter a valid term.");
    if (isNaN(rateNum) || rateNum < 0) return setError("Please enter a valid interest rate.");

    setLoading(true);
    // Simulate processing delay (also helps to show a spinner if desired)
    setTimeout(() => {
      try {
        const { payment, schedule, totals } = mortgageSchedule({
          loan: loanNum,
          annualRate: rateNum,
          years: yearsNum,
          frequency,
          extra: extraNum
        });
        setMonthly(payment);
        setSchedule(schedule);
        setTotals(totals);
        setStep(3); // go to results
      } catch (err) {
        setError("An unexpected calculation error occurred.");
      } finally {
        setLoading(false);
      }
    }, 250);
  };

  const clearAll = () => {
    setLoan(""); setYears("20"); setRate("6.5"); setIncome(""); setExtra("0"); setSchedule([]); setMonthly(null); setTotals(null);
    localStorage.removeItem("mc_inputs");
  };

  return (
    <div className="app">
      <header className="header">
        <div className="logo">🏠 MortgageCalc</div>
        <div className="header-actions">
          <button onClick={() => { setStep(1); window.scrollTo({top:0, behavior:"smooth"}); }}>New</button>
          <button onClick={() => { navigator.clipboard?.writeText(JSON.stringify({loan, years, rate})); alert("Inputs copied to clipboard"); }}>Share</button>
        </div>
      </header>

      <main className="container">
        <Stepper step={step} setStep={setStep} />

        <div className="content">
          <section className="leftpane" aria-live="polite">
            {step === 1 && (
              <>
                <h2>Basic details</h2>
                <InputRow id="loan" label="Loan amount" value={loan} onChange={setLoan} suffix="₹" tooltip="Enter the principal loan amount you want to borrow" placeholder="e.g. 15,00,000" />
                <InputRow id="years" label="Term (years)" value={years} onChange={setYears} tooltip="Number of years to repay the loan" placeholder="e.g. 20" type="number" />
                <InputRow id="rate" label="Interest rate (annual %)" value={rate} onChange={setRate} tooltip="Annual nominal interest rate" placeholder="e.g. 6.5" type="number" />
                <InputRow id="income" label="Gross monthly income (optional)" value={income} onChange={setIncome} tooltip="Helps estimate affordability" placeholder="e.g. 60000" type="number" />
                <div className="row">
                  <button className="btn primary" onClick={calculate} disabled={loading}>{loading ? "Calculating…" : "Calculate"}</button>
                  <button className="btn" onClick={() => setStep(2)}>More options</button>
                </div>
                <div className="hint">Tip: Use “More options” to view payment frequency or add extra payments.</div>
              </>
            )}

            {step === 2 && (
              <>
                <h2>Options</h2>
                <div className="form-block">
                  <label>Payment frequency</label>
                  <select value={frequency} onChange={(e) => setFrequency(Number(e.target.value))}>
                    <option value={12}>Monthly</option>
                    <option value={26}>Bi-weekly</option>
                    <option value={52}>Weekly</option>
                  </select>
                </div>

                <InputRow id="extra" label="Extra monthly payment (optional)" value={extra} onChange={setExtra} tooltip="Extra payments reduce interest and shorten the loan" placeholder="e.g. 0" type="number" />

                <div className="row">
                  <button className="btn primary" onClick={calculate}>Calculate</button>
                  <button className="btn" onClick={() => setStep(1)}>Back</button>
                </div>

                <details className="details">
                  <summary>Step-by-step guide</summary>
                  <ol>
                    <li>Enter the loan amount, rate and term.</li>
                    <li>Review options and add extra payments if any.</li>
                    <li>Press Calculate to view monthly payment and breakdown.</li>
                  </ol>
                </details>
              </>
            )}

            {step === 3 && (
              <>
                <h2>Inputs (edit)</h2>
                <InputRow id="loan2" label="Loan amount" value={loan} onChange={setLoan} suffix="₹" />
                <InputRow id="rate2" label="Interest rate (annual %)" value={rate} onChange={setRate} type="number" />
                <div className="row">
                  <button className="btn primary" onClick={calculate}>Recalculate</button>
                  <button className="btn" onClick={() => { setStep(1); }}>Edit inputs</button>
                </div>
                <div className="row small">
                  <button className="btn" onClick={() => { localStorage.setItem("mc_snapshot", JSON.stringify({loan, rate, years, extra, date: new Date().toISOString()})); alert("Snapshot saved"); }}>Save snapshot</button>
                  <button className="btn" onClick={clearAll}>Clear</button>
                </div>
              </>
            )}

            {error && <div className="error" role="alert">{error}</div>}
          </section>

          <aside className="rightpane" aria-live="polite">
            <h2>Results</h2>
            <ResultsPanel monthly={monthly} totals={totals} schedule={schedule} />
            <div className="explain">
              <h4>How to interpret</h4>
              <p>
                Monthly payment includes principal + interest. Total interest is the extra amount you'll pay over the life of the loan.
                Use the chart to see how payments are split. Hover on bars to view month-by-month details (tooltips show on desktop).
              </p>
            </div>

            <div className="actions">
              <button className="btn" onClick={() => {
                const payload = {loan, rate, years, monthly, totals};
                const blob = new Blob([JSON.stringify(payload, null, 2)], {type: "application/json"});
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url; a.download = "mortgage-summary.json"; a.click();
                URL.revokeObjectURL(url);
              }}>Export summary</button>
              <button className="btn" onClick={() => { window.print(); }}>Print</button>
            </div>
          </aside>
        </div>
      </main>

      <footer className="footer">
        <div>Need more help? <button className="link-like" onClick={() => alert("Open help modal (not implemented in wireframe) — consider adding step-by-step checklist and glossary.")}>Open guide</button></div>
        <div>© {new Date().getFullYear()} MortgageCalc</div>
      </footer>
    </div>
  );
}
