import { useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FileUp } from "lucide-react";
import type { ClinicDb, Text } from "@/domain/types";
import { langOf } from "@/i18n";
import { AccessDenied } from "@/components/AccessDenied";
import { SeverityBadge } from "@/components/SeverityBadge";
import { Button } from "@/components/ui/button";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ClinicScreen } from "@/lib/useClinic";
import { useRole } from "@/lib/useRole";
import { formatThreshold } from "@/screens/rules/logic";
import { COLUMNS, FT4_NGDL_TO_PMOL, applyImport, isValid, previewFile, type ImportResult, type Measure, type Preview, type PreviewRow } from "./logic";
import "./style.css";

/** The sample lab file (invented patients p1..p7 and one unknown ID), served from public/samples/. */
export const SAMPLE_FILE = "lab-results.csv";
const SAMPLE_URL = `/samples/${SAMPLE_FILE}`;

type Update = (f: (db: ClinicDb) => ClinicDb) => void;

/** Import lab results from a lab file (CSV): preview with per-row checks, then save only the valid rows (REQ-LAB-*). Clinician only. */
export default function LabImportScreen() {
  const { role } = useRole();
  if (role !== "clinician") return <AccessDenied slug="lab-import" />;
  return moduleRoutes("lab-import", <LabImport />);
}

function LabImport() {
  const { t } = useTranslation("lab-import");
  const common = useTranslation().t;
  return (
    <ClinicScreen>
      {({ db, update }) => (
        <>
          <main>
            <PageHead slug="lab-import" lead={t("lead")} />
            <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
            <p className="disclaimer">{t("disclaimer")}</p>
            <Importer db={db} update={update} />
          </main>
          <footer className="page-foot">{common("footer")}</footer>
        </>
      )}
    </ClinicScreen>
  );
}

function Importer({ db, update }: { db: ClinicDb; update: Update }) {
  const { t } = useTranslation("lab-import");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [loadError, setLoadError] = useState(false);

  const read = (file: string, text: string) => { setResult(null); setLoadError(false); setPreview(previewFile(db, file, text)); };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) read(f.name, await f.text());
  };
  const useSample = async () => {
    try {
      const r = await fetch(SAMPLE_URL);
      if (!r.ok) throw new Error(String(r.status));
      read(SAMPLE_FILE, await r.text());
    } catch { setLoadError(true); }
  };
  const save = () => {
    if (!preview) return;
    let out: ImportResult | null = null;
    update((d) => { const o = applyImport(d, preview); out = o.result; return o.db; });
    setResult(out);
    setPreview(null);
  };

  return (
    <>
      <section className="card" aria-labelledby="li-file-h">
        <h2 className="as-h3" id="li-file-h">{t("file.title")}</h2>
        <p className="muted small" data-testid="import-format">{t("file.format", { columns: COLUMNS.join(", "), factor: FT4_NGDL_TO_PMOL, ngdl: "ng/dL" })}</p>
        <div className="btn-row">
          <label className="btn primary li-pick">
            <FileUp aria-hidden="true" />{t("file.choose")}
            <input type="file" accept=".csv,text/csv" className="sr-only" data-testid="import-file" onChange={(e) => void onFile(e)} />
          </label>
          <Button data-testid="import-sample" onClick={() => void useSample()}>{t("file.sample")}</Button>
          <a className="btn link" href={SAMPLE_URL} download={SAMPLE_FILE} data-testid="import-sample-link">{t("file.download")}</a>
        </div>
        {loadError && <p className="form-error" role="alert">{t("file.loadError")}</p>}
      </section>
      {preview && <PreviewCard db={db} preview={preview} onSave={save} onCancel={() => setPreview(null)} />}
      {result && <ResultCard db={db} result={result} />}
    </>
  );
}

function PreviewCard({ db, preview, onSave, onCancel }: { db: ClinicDb; preview: Preview; onSave: () => void; onCancel: () => void }) {
  const { t } = useTranslation("lab-import");
  const common = useTranslation().t;
  const valid = preview.rows.filter(isValid).length;
  const rejected = preview.rows.length - valid;
  return (
    <section className="card" aria-labelledby="li-prev-h" data-testid="import-preview">
      <h2 className="as-h3" id="li-prev-h">{t("preview.title")}</h2>
      <p><span className="mono li-file" data-testid="import-file-name">{preview.file}</span></p>
      {preview.fileError ? <p className="form-error" role="alert" data-testid="import-file-error">{t(`preview.fileError.${preview.fileError}`, { columns: COLUMNS.join(", ") })}</p> : (
        <>
          <p aria-live="polite" data-testid="import-counts" data-valid={valid} data-rejected={rejected}>{t("preview.counts", { rows: preview.rows.length, valid, rejected })}</p>
          <p className="inline-note">{t("preview.note")}</p>
          <ul className="li-rows">{preview.rows.map((r) => <RowCard key={r.line} row={r} name={db.patients.find((p) => p.id === r.patientId)?.name} />)}</ul>
        </>
      )}
      <div className="btn-row li-actions">
        <Button variant="primary" data-testid="import-save" disabled={valid === 0} onClick={onSave}>{t("preview.save", { count: valid })}</Button>
        <Button variant="no" data-testid="import-cancel" onClick={onCancel}>{common("cancel")}</Button>
      </div>
    </section>
  );
}

function RowCard({ row: r, name }: { row: PreviewRow; name?: Text }) {
  const { t, i18n } = useTranslation("lab-import");
  const lang = langOf(i18n.language);
  const ok = isValid(r);
  return (
    <li className={`li-row ${ok ? "ok" : "bad"}`} data-testid="import-row" data-line={r.line} data-patient={r.patientId} data-status={ok ? "valid" : "error"}>
      <div className="li-row-head">
        <span className="muted small">{t("row.line", { line: r.line })}</span>
        <span className={`tag ${ok ? "ok" : "bad"}`} data-testid="import-row-status">{t(ok ? "row.valid" : "row.rejected")}</span>
      </div>
      <p className="li-patient" data-testid="import-row-patient">
        {name ? <b>{name[lang]}</b> : <b>{t("row.noMatch")}</b>} <span className="mono muted">{r.patientId || "—"}</span>
      </p>
      <dl className="li-facts">
        <div><dt>{t("row.date")}</dt><dd className="mono date" data-testid="import-row-date">{r.date || "—"}</dd></div>
        <div><dt>TSH</dt><dd data-testid="import-row-tsh"><MeasureText m={r.tsh} unit="mIU/L" /></dd></div>
        <div><dt>{t("row.ft4")}</dt><dd data-testid="import-row-ft4" data-converted={r.ft4.converted}><MeasureText m={r.ft4} unit="pmol/L" /></dd></div>
      </dl>
      {r.errors.length > 0 && (
        <ul className="li-errors">
          {r.errors.map((e, i) => <li key={i} className="form-error" data-testid="import-row-error" data-code={e.code} data-field={e.field}>{t(`error.${e.code}`, { field: t(`field.${e.field}`) })}</li>)}
        </ul>
      )}
    </li>
  );
}

/** A value as written in the file and, when converted, the value the record will keep. */
function MeasureText({ m, unit }: { m: Measure; unit: string }) {
  const written = m.raw ? `${m.raw} ${m.unit}`.trim() : "—";
  if (m.value === undefined || !m.converted) return <>{m.value === undefined ? written : `${m.value} ${unit}`}</>;
  return <>{written} <span aria-hidden="true">→</span><span className="sr-only">=</span> <b>{m.value} {unit}</b></>;
}

function ResultCard({ db, result }: { db: ClinicDb; result: ImportResult }) {
  const { t, i18n } = useTranslation("lab-import");
  const lang = langOf(i18n.language);
  return (
    <section className="card" aria-labelledby="li-res-h" data-testid="import-result" data-saved={result.saved.length} data-rejected={result.rejected}>
      <h2 className="as-h3" id="li-res-h">{t("result.title")}</h2>
      <p role="status">{t("result.counts", { file: result.file, saved: result.saved.length, rejected: result.rejected })}</p>
      <ul className="li-saved">
        {result.saved.map((s) => (
          <li key={s.labId} data-testid="import-result-row" data-patient={s.patientId} data-lab={s.labId}>
            <Link to={`/patients/${s.patientId}#labs`} data-testid="import-result-link">{db.patients.find((p) => p.id === s.patientId)?.name[lang] ?? s.patientId}</Link>
            {s.flags.length === 0 ? <span className="muted small">{t("result.noFlags")}</span> : s.flags.map((f) => (
              <span key={f.id} className="li-flag" data-testid="import-result-flag" data-rule={f.ruleId} data-version={f.version} data-severity={f.severity}>
                <span className="mono">{f.ruleId} v{f.version}</span> <SeverityBadge severity={f.severity} /> <span className="muted small">{formatThreshold(f.value, f.unit)} {f.unit}</span>
              </span>
            ))}
          </li>
        ))}
      </ul>
      <p className="muted small">{t("result.note")}</p>
    </section>
  );
}
