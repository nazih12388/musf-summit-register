import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, ClipboardPaste } from 'lucide-react';
import { Modal } from '../common/Modal';
import { getDefaultSectionForClass, resolveClassSectionId } from '../../utils/classSection';

export const BulkImportStudentsModal = ({
  isOpen,
  onClose,
  students = [],
  classes = [],
  teams = [],
  actorName = 'admin',
  onBulkImportStudents,
  onDeleteStudent,
  onSuccess
}) => {
  const [mode, setMode] = useState('file'); // 'file' | 'paste'
  const [pasteText, setPasteText] = useState('');
  const [previewList, setPreviewList] = useState([]);
  const [errors, setErrors] = useState([]);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const resetState = () => {
    setPasteText('');
    setPreviewList([]);
    setErrors([]);
    setIsImporting(false);
  };

  const handleClose = () => {
    resetState();
    onClose?.();
  };

  const resolveClassId = (rawClass) => {
    const q = String(rawClass || '').trim().toLowerCase();
    if (!q) return classes[0]?.id || 'c1';
    const normQ = q.replace(/\s+/g, '');
    const match = classes.find(
      (c) =>
        c.id?.toLowerCase() === q ||
        c.name?.toLowerCase() === q ||
        c.name?.toLowerCase().replace(/\s+/g, '') === normQ
    );
    if (match) return match.id;
    // Fallback by class number (e.g., "Class 2", "2", "D2" -> "c2")
    const numMatch = q.match(/([1-5])/);
    if (numMatch) {
      const byNum = classes.find((c) => c.id === `c${numMatch[1]}` || c.name?.includes(numMatch[1]));
      return byNum ? byNum.id : `c${numMatch[1]}`;
    }
    return classes[0]?.id || 'c1';
  };

  const resolveTeamId = (rawTeam) => {
    const q = String(rawTeam || '').trim().toLowerCase();
    if (!q) return '';
    const match = teams.find(
      (t) => t.id?.toLowerCase() === q || t.name?.toLowerCase().includes(q)
    );
    return match ? match.id : '';
  };

  const processRows = (rows) => {
    const errs = [];
    const valid = [];

    rows.forEach((rawRow, idx) => {
      // Normalize keys (trim + lowercase) so "NAME ", "Full Name", "Student Name", etc. all match
      const norm = {};
      Object.keys(rawRow || {}).forEach((k) => {
        norm[String(k).trim().toLowerCase()] = rawRow[k];
      });

      const pick = (...keys) => {
        for (const k of keys) {
          if (norm[k] !== undefined && String(norm[k]).trim() !== '') {
            return String(norm[k]).trim();
          }
        }
        return '';
      };

      let name = pick(
        'name',
        'name of student',
        'student name',
        'full name',
        'fullname',
        'student',
        'candidate name',
        'candidate',
        'students name',
        'student_name'
      );

      // Fallback: if header wasn't recognized, pick the first non-numeric text value in the row
      if (!name) {
        const vals = Object.values(rawRow || {})
          .map((v) => String(v ?? '').trim())
          .filter(Boolean);
        const textVal = vals.find((v) => /[a-zA-Z\u0D00-\u0D7F]/.test(v) && !/^(sl\.?\s*no|no\.?|name|cic|class)$/i.test(v));
        if (textVal) name = textVal;
      }

      const cicNo = pick('cicno', 'cic', 'cic no', 'cic number', 'cic_no', 'admn no', 'admission no', 'reg no', 'id');
      const classRaw = pick('classname', 'class', 'classid', 'class_id', 'batch', 'std', 'division');
      const teamRaw = pick('teamname', 'team', 'house', 'teamid', 'house name', 'group');
      const phone = pick('phone', 'mobile', 'mobile no', 'contact', 'phone no', 'whatsapp');

      if (!name) {
        errs.push(`Row ${idx + 1}: Missing student name (skipped).`);
        return;
      }

      const classId = resolveClassId(classRaw);
      const clsObj = classes.find((c) => c.id === classId);
      const teamId = resolveTeamId(teamRaw);

      const resolvedSecId = resolveClassSectionId(
        clsObj,
        getDefaultSectionForClass(classRaw || classId) || 'thamheediyya'
      );

      valid.push({
        name,
        cicNo,
        classId,
        className: clsObj?.name || classRaw || 'Class 1',
        section: resolvedSecId,
        sectionId: resolvedSecId,
        teamId,
        phone
      });
    });

    setErrors(errs);
    setPreviewList(valid);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrors([]);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
      processRows(rows);
    } catch (err) {
      setErrors([`Failed to read file: ${err?.message || 'Invalid Excel/CSV file'}`]);
    }
  };

  const handleParsePaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const rows = lines.map((line) => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(',');
      return {
        name: (parts[0] || '').trim(),
        cicNo: (parts[1] || '').trim(),
        className: (parts[2] || '').trim(),
        teamName: (parts[3] || '').trim(),
        phone: (parts[4] || '').trim()
      };
    });
    processRows(rows);
  };

  const handleConfirmImport = async () => {
    if (previewList.length === 0 || isImporting) return;
    setIsImporting(true);
    try {
      if (replaceExisting && Array.isArray(students) && students.length > 0 && onDeleteStudent) {
        students.forEach((st) => {
          if (st?.id) onDeleteStudent(st.id, actorName);
        });
      }
      const res = await onBulkImportStudents?.(previewList, actorName);
      const count = res?.importedCount ?? previewList.length;
      resetState();
      onSuccess?.(`Successfully imported ${count} students!`);
      onClose?.();
    } catch (err) {
      setErrors([err?.message || 'Failed to import students']);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Bulk Import Students" maxWidth="max-w-2xl">
      <div className="space-y-4 text-[13px]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`px-3.5 py-2 rounded-[10px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'file'
                ? 'bg-[#0E7C86] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel / CSV Upload</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('paste')}
            className={`px-3.5 py-2 rounded-[10px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'paste'
                ? 'bg-[#0E7C86] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>Paste Rows</span>
          </button>
        </div>

        {mode === 'file' ? (
          <label className="block border-2 border-dashed border-[#CBD5E1] dark:border-slate-700 rounded-[12px] p-6 text-center cursor-pointer hover:border-[#0E7C86] transition">
            <Upload className="w-7 h-7 mx-auto text-[#0E7C86] mb-2" />
            <p className="font-medium text-[#0F2A4A] dark:text-slate-100">
              Click to select Excel (.xlsx, .xls) or CSV file
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Columns: Name, CIC No, Class, House/Team (optional), Phone (optional)
            </p>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">
              Paste one student per line: <code>Name, CIC No, Class</code> (comma or tab separated)
            </p>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"Muhammed Ali, 1045, D1\nAhmed Rasheed, 1046, D2"}
              className="w-full px-3.5 py-2.5 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleParsePaste}
              className="px-4 py-2 rounded-[10px] bg-[#0F2A4A] text-white text-xs font-medium cursor-pointer"
            >
              Preview Rows
            </button>
          </div>
        )}

        {errors.length > 0 && (
          <div className="p-3 rounded-[10px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-xs space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" />
              <span>Notices ({errors.length})</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 max-h-24 overflow-y-auto">
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {previewList.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Ready to import: {previewList.length} students</span>
              </span>
            </div>
            <div className="max-h-48 overflow-y-auto border border-[#E2E8F0] dark:border-white/[0.08] rounded-[10px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
                  <tr>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3">CIC</th>
                    <th className="py-2 px-3">Class</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {previewList.slice(0, 50).map((s, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 px-3 font-medium">{s.name}</td>
                      <td className="py-1.5 px-3 tabular-nums">{s.cicNo || '—'}</td>
                      <td className="py-1.5 px-3">
                        {classes.find((c) => c.id === s.classId)?.name || s.classId || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label className="flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 rounded-[10px] px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="rounded border-rose-300 text-rose-600"
              />
              <span>Remove all {students.length} existing students before importing</span>
            </label>
            <button
              type="button"
              disabled={isImporting}
              onClick={handleConfirmImport}
              className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium cursor-pointer disabled:opacity-50"
            >
              {isImporting ? 'Importing...' : `Confirm & Import ${previewList.length} Students`}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default BulkImportStudentsModal;
