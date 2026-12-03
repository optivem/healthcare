import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link2 } from "lucide-react";
import type { ClinicDb } from "@/domain/types";
import { langOf } from "@/i18n";
import { Button } from "@/components/ui/button";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { approveSummary, currentSummary, editAndApprove, rejectSummary, requestDraft, summaryStatus } from "./summary";
import { withDates } from "@/module-template/DateText";

const entryDate = (db: ClinicDb, id: string): string =>
  [...db.visits, ...db.labs, ...db.scans, ...db.treatments].find((e) => e.id === id)?.date ?? "";

/** Scroll to the record entry behind a summary sentence and highlight it until another source is tapped (REQ-AI-4).
 *  Labs, scans and doses have their own rows (`entry-<id>`); visits and other treatments are found in the timeline (`tl-<id>`). */
function showEntry(id: string) {
  const el = document.getElementById(`entry-${id}`) ?? document.getElementById(`tl-${id}`);
  if (!el) return;
  document.querySelectorAll("[data-highlighted]").forEach((e) => e.removeAttribute("data-highlighted"));
  el.setAttribute("data-highlighted", "true");
  el.setAttribute("tabindex", "-1");
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
}

/** The AI summary of one record: a draft the clinician approves, edits then approves, or rejects with a reason (REQ-AI-1..3). */
export function SummaryPanel({ db, patientId, update }: { db: ClinicDb; patientId: string; update: (f: (db: ClinicDb) => ClinicDb) => void }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const [mode, setMode] = useState<"edit" | "reject" | null>(null);
  const [text, setText] = useState("");
  const [reason, setReason] = useState("");
  const status = summaryStatus(db, patientId);
  const s = currentSummary(db, patientId);
  const isDraft = status === "draft" && s;
  const tone = status === "approved" ? "ok" : status === "rejected" ? "bad" : status === "none" ? "" : "warn";
  const kindOf = (id: string) => (id.includes("-visit-") ? "visit" : id.includes("-lab-") ? "lab" : id.includes("-scan-") ? "scan" : "tr");
  const done = () => { setMode(null); setReason(""); };

  return (
    <section className="card" data-testid="summary-panel" aria-labelledby="sum-h">
      <div className="card-top">
        <h2 className="as-h3" id="sum-h">{t("summary.title")}</h2>
        <span className={`tag ${tone}`} data-testid="summary-status" data-status={status}>{t(`summary.status.${status}`)}</span>
      </div>
      <ResponsibleAiNote small>{t("summary.note")}</ResponsibleAiNote>
      {s && status !== "rejected" && (
        <>
          <p className="muted small summary-hint">{t("summary.used")}</p>
          <ol className="summary-sentences" data-testid="summary-text">
            {(s.sentences ?? []).map((x, i) => (
              <li key={i} data-testid="summary-sentence" data-sources={x.sources.join(" ")}>
                <span className="summary-sentence-text">{withDates(x.text[lang])}</span>
                {x.sources.length ? (
                  <span className="summary-sources" role="group" aria-label={t("summary.sourcesOf", { n: i + 1 })}>
                    {x.sources.map((id) => {
                      const label = t(`summary.entry.${kindOf(id)}`, { date: entryDate(db, id) });
                      return (
                        <button key={id} type="button" className="summary-source" data-testid="summary-source" data-entry={id}
                          aria-label={t("summary.show", { entry: label })} onClick={() => showEntry(id)}>
                          <Link2 aria-hidden="true" />{withDates(label)}
                        </button>
                      );
                    })}
                  </span>
                ) : <span className="muted small summary-no-source" data-testid="summary-sentence-edited">{t("summary.noSource")}</span>}
              </li>
            ))}
          </ol>
          <div className="summary-meta">
            <div className="summary-conf" data-testid="summary-confidence">
              <ConfidenceChip value={s.confidence} />
              <ConfidenceMeter value={s.confidence} label={t("summary.confidence")} />
            </div>
          </div>
        </>
      )}
      {s && status === "rejected" && <p className="inline-note">{t("summary.rejectedWhy", { reason: s.rejectReason ?? "" })}</p>}
      {status === "outdated" && <p className="guard small" data-testid="summary-outdated">{t("summary.outdated")}</p>}
      {isDraft && !mode && (
        <div className="btn-row">
          <Button variant="ok" data-testid="summary-approve" onClick={() => update((d) => approveSummary(d, s.id))}>{t("summary.approve")}</Button>
          <Button data-testid="summary-edit" onClick={() => { setText(s.text[lang]); setMode("edit"); }}>{t("summary.edit")}</Button>
          <Button variant="no" data-testid="summary-reject" onClick={() => setMode("reject")}>{t("summary.reject")}</Button>
        </div>
      )}
      {isDraft && mode === "edit" && (
        <form className="form" onSubmit={(e) => { e.preventDefault(); update((d) => editAndApprove(d, s.id, text)); done(); }}>
          <label className="field"><span>{t("summary.editLabel")}</span><textarea data-testid="summary-edit-text" value={text} onChange={(e) => setText(e.target.value)} /></label>
          <p className="muted small">{t("summary.editKeeps")}</p>
          <div className="btn-row">
            <Button variant="primary" type="submit" data-testid="summary-edit-save" disabled={!text.trim()}>{t("summary.editSave")}</Button>
            <Button type="button" variant="no" onClick={done}>{t("form.cancel")}</Button>
          </div>
        </form>
      )}
      {isDraft && mode === "reject" && (
        <form className="form" onSubmit={(e) => { e.preventDefault(); update((d) => rejectSummary(d, s.id, reason)); done(); }}>
          <label className="field"><span>{t("summary.reason")}</span><input type="text" data-testid="summary-reject-reason" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <div className="btn-row">
            <Button variant="primary" type="submit" data-testid="summary-reject-confirm" disabled={!reason.trim()}>{t("summary.rejectConfirm")}</Button>
            <Button type="button" variant="no" onClick={done}>{t("form.cancel")}</Button>
          </div>
        </form>
      )}
      {(status === "none" || status === "rejected" || status === "outdated") && (
        <div className="btn-row">
          <Button variant="primary" data-testid="summary-request-draft" onClick={() => update((d) => requestDraft(d, patientId))}>{t("summary.request")}</Button>
        </div>
      )}
      {status !== "none" && <p className="inline-note">{t("summary.patientSees")}</p>}
    </section>
  );
}
