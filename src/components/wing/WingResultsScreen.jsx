import React, { useState, useMemo } from 'react';
import {
  Award,
  Edit2,
  FileCheck,
  Download,
  Plus,
  Trash2,
  Send,
  Layers,
  Eye,
  Image as ImageIcon
} from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  MedalIcon,
  SectionHeader,
  SegmentedControl,
  Sheet,
  EmptyState
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import {
  generateCertificatePDF,
  bulkGenerateCertificatesPDF,
  downloadCertificatePNG,
  resolveCertificateTemplate,
  applyCitationTemplate
} from '../../utils/certificate';
import { CertificateTemplateEditorSheet } from './CertificateTemplateEditorSheet';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const WingResultsScreen = ({
  wingPrograms = [],
  wings = [],
  allWings = [],
  students = [],
  classes = [],
  teams = [],
  classesMap = {},
  certificates = [],
  selectedWingId = 'all',
  canEnterResults = false,
  canPublishResults = false,
  actorName = 'Official',
  wingSwitcher = null,
  onSaveCompetitionResults,
  onAddCertificate,
  onDeleteCertificate,
  onTogglePublishCertificate,
  onUpdateWing,
  onUpdateProgram
}) => {
  const { tr } = useLanguage();
  const { sendNotification } = useApp();
  const [pendingNotifyResults, setPendingNotifyResults] = useState(null);
  const [segment, setSegment] = useState('due'); // 'due' | 'published' | 'certificates' | 'templates'

  // Prize Allocation Editor State
  const [editingProg, setEditingProg] = useState(null);
  const [firstIds, setFirstIds] = useState([]);
  const [secondIds, setSecondIds] = useState([]);
  const [thirdIds, setThirdIds] = useState([]);
  const [juryIds, setJuryIds] = useState([]);
  const [pointsConfig, setPointsConfig] = useState({ first: 10, second: 7, third: 5, jury: 2 });
  const [prizeLabels, setPrizeLabels] = useState({ first: '', second: '', third: '', jury: '' });
  const [autoIssueCerts, setAutoIssueCerts] = useState(true);
  const [remarks, setRemarks] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Certificates Hub State
  const [certFilter, setCertFilter] = useState('all'); // 'all' | 'winner' | 'participation' | 'published' | 'draft'
  const [issueCertOpen, setIssueCertOpen] = useState(false);
  const [certForm, setCertForm] = useState(() => ({
    programId: '',
    wingId: '',
    studentId: '',
    category: 'WING_WINNER',
    place: '1st',
    prizeLabel: '',
    awardTitle: '',
    citation: '',
    issueDate: new Date().toISOString().split('T')[0],
    isPublished: true
  }));

  // Template Editor State
  const [templateTarget, setTemplateTarget] = useState(null); // null | { kind: 'wing'|'program', targetObj, wingObj }

  const wingsPool = allWings.length > 0 ? allWings : wings;
  const wingsMap = useMemo(
    () => Object.fromEntries((wingsPool || []).map((w) => [w.id, w])),
    [wingsPool]
  );
  const studentsMap = useMemo(
    () => Object.fromEntries((students || []).map((s) => [s.id, s])),
    [students]
  );
  const teamsMap = useMemo(
    () => Object.fromEntries((teams || []).map((t) => [t.id, t])),
    [teams]
  );
  const programsMap = useMemo(
    () => Object.fromEntries((wingPrograms || []).map((p) => [p.id, p])),
    [wingPrograms]
  );

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const competitions = useMemo(
    () =>
      (wingPrograms || [])
        .filter((p) => p.type === 'competition')
        .filter((p) => (selectedWingId === 'all' ? true : p.wingId === selectedWingId)),
    [wingPrograms, selectedWingId]
  );

  const nonMeetingPrograms = useMemo(
    () =>
      (wingPrograms || [])
        .filter((p) => p.type !== 'meeting')
        .filter((p) => (selectedWingId === 'all' ? true : p.wingId === selectedWingId)),
    [wingPrograms, selectedWingId]
  );

  const dueList = useMemo(
    () =>
      competitions.filter(
        (p) => !p.resultsPublished && !p.winners?.firstPlace && !p.winners?.firstPlaces?.length
      ),
    [competitions]
  );

  const publishedList = useMemo(
    () =>
      competitions.filter(
        (p) => p.resultsPublished || p.winners?.firstPlace || p.winners?.firstPlaces?.length
      ),
    [competitions]
  );

  const visibleWingIds = useMemo(
    () =>
      selectedWingId === 'all'
        ? new Set((wings || []).map((w) => w.id))
        : new Set([selectedWingId]),
    [selectedWingId, wings]
  );

  const scopedCertificates = useMemo(() => {
    return (certificates || []).filter((c) => {
      if (c.wingId && visibleWingIds.has(c.wingId)) return true;
      if (c.programId && programsMap[c.programId]) return true;
      return selectedWingId === 'all' && c.category?.startsWith('WING_');
    });
  }, [certificates, visibleWingIds, programsMap, selectedWingId]);

  const filteredCertificates = useMemo(() => {
    return scopedCertificates.filter((c) => {
      if (certFilter === 'winner') return c.category === 'WING_WINNER' || Boolean(c.place);
      if (certFilter === 'participation') return c.category === 'WING_PARTICIPATION';
      if (certFilter === 'published') return c.isPublished !== false;
      if (certFilter === 'draft') return c.isPublished === false;
      return true;
    });
  }, [scopedCertificates, certFilter]);

  // Open Prize Allocation Editor
  const openEditor = (prog) => {
    const src = prog.winnersDraft || prog.winners || {};
    const extractIds = (arr, single) => {
      if (Array.isArray(arr) && arr.length > 0) {
        return arr.map((x) => x.studentId || x.id).filter(Boolean);
      }
      if (single?.studentId || single?.id) return [single.studentId || single.id];
      return [];
    };
    const cfg = src.prizeConfig || {};
    setFirstIds(extractIds(src.firstPlaces, src.firstPlace));
    setSecondIds(extractIds(src.secondPlaces, src.secondPlace));
    setThirdIds(extractIds(src.thirdPlaces, src.thirdPlace));
    setJuryIds(extractIds(src.juryPlaces, null));
    setPointsConfig({
      first: Number(cfg.first ?? src.firstPlaces?.[0]?.points ?? 10),
      second: Number(cfg.second ?? src.secondPlaces?.[0]?.points ?? 7),
      third: Number(cfg.third ?? src.thirdPlaces?.[0]?.points ?? 5),
      jury: Number(cfg.jury ?? src.juryPlaces?.[0]?.points ?? 2)
    });
    setPrizeLabels({
      first: cfg.prizeFirst || src.firstPlaces?.[0]?.prize || '',
      second: cfg.prizeSecond || src.secondPlaces?.[0]?.prize || '',
      third: cfg.prizeThird || src.thirdPlaces?.[0]?.prize || '',
      jury: cfg.prizeJury || src.juryPlaces?.[0]?.prize || ''
    });
    setRemarks(src.remarks || '');
    setAutoIssueCerts(!prog.resultsPublished);
    setEditingProg(prog);
  };

  const buildWinnerEntries = (ids, pts, prize) =>
    ids
      .map((sId) => {
        const reg = (editingProg?.registeredStudents || []).find(
          (r) => r.studentId === sId || r.id === sId
        );
        const st = studentsMap[sId];
        const name = reg?.name || st?.name;
        if (!name) return null;
        return {
          studentId: reg?.studentId || st?.id || sId,
          cicNo: reg?.cicNo || st?.cicNo || '',
          name,
          teamName: reg?.teamId || st?.teamId || '',
          points: Number(pts) || 0,
          prize: prize || ''
        };
      })
      .filter(Boolean);

  const issueCertForStudent = ({
    studentObj,
    programObj,
    wingObj,
    category,
    place,
    prizeLabel,
    awardTitle,
    citation,
    issueDate,
    isPublished
  }) => {
    if (!onAddCertificate || !studentObj) return;
    const clsName = classesMap[studentObj.classId]?.name || studentObj.className || 'Class';
    const teamName = teamsMap[studentObj.teamId]?.name || studentObj.teamName || 'House Team';
    const tpl = resolveCertificateTemplate(programObj, wingObj);
    const resolvedCitation =
      citation ||
      (tpl?.citationTemplate
        ? applyCitationTemplate(tpl.citationTemplate, {
            studentName: studentObj.name,
            programTitle: programObj?.title || 'Wing Program',
            place: place || 'Merit',
            wingName: wingObj?.name || 'Union Wing',
            cicNo: studentObj.cicNo,
            className: clsName,
            teamName,
            prizeLabel,
            issueDate
          })
        : '');

    onAddCertificate(
      {
        studentId: studentObj.id,
        studentName: studentObj.name,
        cicNo: studentObj.cicNo || '',
        classId: studentObj.classId || '',
        className: clsName,
        teamId: studentObj.teamId || '',
        teamName,
        wingId: wingObj?.id || programObj?.wingId || '',
        wingName: wingObj?.name || 'Union Wing',
        wingShortName: wingObj?.shortName || wingObj?.name || 'Wing',
        programId: programObj?.id || '',
        programTitle: programObj?.title || '',
        category,
        place: place || '',
        prizeLabel: prizeLabel || '',
        awardTitle,
        citation: resolvedCitation,
        template: tpl || null,
        issueDate: issueDate || new Date().toISOString().split('T')[0],
        isPublished: Boolean(isPublished)
      },
      actorName
    );
  };

  const handleSave = (isDraft) => {
    if (!editingProg) return;
    const firstEntries = buildWinnerEntries(firstIds, pointsConfig.first, prizeLabels.first);
    const secondEntries = buildWinnerEntries(secondIds, pointsConfig.second, prizeLabels.second);
    const thirdEntries = buildWinnerEntries(thirdIds, pointsConfig.third, prizeLabels.third);
    const juryEntries = buildWinnerEntries(juryIds, pointsConfig.jury, prizeLabels.jury);

    const payload = {
      firstPlaces: firstEntries,
      secondPlaces: secondEntries,
      thirdPlaces: thirdEntries,
      juryPlaces: juryEntries,
      prizeConfig: {
        first: Number(pointsConfig.first) || 0,
        second: Number(pointsConfig.second) || 0,
        third: Number(pointsConfig.third) || 0,
        jury: Number(pointsConfig.jury) || 0,
        prizeFirst: prizeLabels.first,
        prizeSecond: prizeLabels.second,
        prizeThird: prizeLabels.third,
        prizeJury: prizeLabels.jury
      },
      remarks
    };
    onSaveCompetitionResults?.(editingProg.id, payload, actorName, { isDraft });

    if (!isDraft && autoIssueCerts && onAddCertificate) {
      const wingObj = wingsMap[editingProg.wingId];
      const tiers = [
        { entries: firstEntries, place: '1st', prize: prizeLabels.first },
        { entries: secondEntries, place: '2nd', prize: prizeLabels.second },
        { entries: thirdEntries, place: '3rd', prize: prizeLabels.third },
        { entries: juryEntries, place: 'Special Jury', prize: prizeLabels.jury }
      ];
      let issued = 0;
      tiers.forEach(({ entries, place, prize }) => {
        entries.forEach((entry) => {
          const alreadyExists = scopedCertificates.some(
            (c) => c.programId === editingProg.id && c.studentId === entry.studentId && c.place === place
          );
          if (alreadyExists) return;
          const stObj = studentsMap[entry.studentId] || {
            id: entry.studentId,
            name: entry.name,
            cicNo: entry.cicNo
          };
          issueCertForStudent({
            studentObj: stObj,
            programObj: editingProg,
            wingObj,
            category: 'WING_WINNER',
            place,
            prizeLabel: prize,
            awardTitle: `${place} Prize — ${editingProg.title}`,
            citation: '',
            issueDate: editingProg.date || new Date().toISOString().split('T')[0],
            isPublished: true
          });
          issued += 1;
        });
      });
      if (issued > 0) {
        showToast(`Published results & allocated ${issued} templated certificate(s)`);
      }
    }

    if (!isDraft) {
      const firstNames = firstEntries.map((x) => x.name || x.studentName).filter(Boolean).join(', ');
      const wingObj = wingsMap[editingProg.wingId];
      setPendingNotifyResults({
        programId: editingProg.id,
        title: editingProg.title,
        wingId: editingProg.wingId,
        wingName: wingObj?.name || wingObj?.shortName || 'Union Wing',
        firstNames
      });
    }

    setEditingProg(null);
  };

  const toggleIdInRank = (setRankList, studentId) => {
    setRankList((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const participantOptions = useMemo(() => {
    if (!editingProg) return [];
    const registered = Array.isArray(editingProg.registeredStudents) ? editingProg.registeredStudents : [];
    return registered.length > 0
      ? registered.map((r) => ({ id: r.studentId || r.cicNo, name: r.name, cicNo: r.cicNo }))
      : (students || []).map((s) => ({ id: s.id, name: s.name, cicNo: s.cicNo }));
  }, [editingProg, students]);

  const openIssueCertSheet = (preProg = null) => {
    const defaultProg = preProg || nonMeetingPrograms[0] || null;
    const defaultWingId =
      defaultProg?.wingId ||
      (selectedWingId !== 'all' ? selectedWingId : wings[0]?.id || '');
    const defaultWing = wingsMap[defaultWingId];
    const regList = defaultProg?.registeredStudents || [];
    const defaultStudentId = regList[0]?.studentId || students[0]?.id || '';
    const titleSuffix = defaultProg?.title || defaultWing?.shortName || 'Wing';
    setCertForm({
      programId: defaultProg?.id || '',
      wingId: defaultWingId,
      studentId: defaultStudentId,
      category: 'WING_WINNER',
      place: '1st',
      prizeLabel: '',
      awardTitle: `1st Prize — ${titleSuffix}`,
      citation: '',
      issueDate: defaultProg?.date || new Date().toISOString().split('T')[0],
      isPublished: true
    });
    setIssueCertOpen(true);
  };

  const handleSaveManualCertificate = (e) => {
    e.preventDefault();
    const st = studentsMap[certForm.studentId];
    if (!st) return;
    const progObj = certForm.programId ? programsMap[certForm.programId] : null;
    const wingObj = wingsMap[certForm.wingId || progObj?.wingId];
    issueCertForStudent({
      studentObj: st,
      programObj: progObj,
      wingObj,
      category: certForm.category,
      place: certForm.category === 'WING_WINNER' ? certForm.place : '',
      prizeLabel: certForm.prizeLabel,
      awardTitle: certForm.awardTitle || `${wingObj?.shortName || 'Union'} Certificate`,
      citation: certForm.citation,
      issueDate: certForm.issueDate,
      isPublished: certForm.isPublished
    });
    setIssueCertOpen(false);
    showToast(`Issued certificate to ${toTitleCase(st.name)}`);
  };

  const handleDownloadCert = (cert) => {
    const prog = cert.programId ? programsMap[cert.programId] : null;
    const wObj = wingsMap[cert.wingId || prog?.wingId];
    const cls = classes.find((c) => c.id === cert.classId);
    generateCertificatePDF({
      ...cert,
      className: cert.className || cls?.name || 'Class',
      template: cert.template || resolveCertificateTemplate(prog, wObj)
    });
  };

  const handleDownloadCertPNG = (cert) => {
    const prog = cert.programId ? programsMap[cert.programId] : null;
    const wObj = wingsMap[cert.wingId || prog?.wingId];
    const cls = classes.find((c) => c.id === cert.classId);
    downloadCertificatePNG({
      ...cert,
      className: cert.className || cls?.name || 'Class',
      template: cert.template || resolveCertificateTemplate(prog, wObj)
    });
  };

  const handleBatchDownload = () => {
    const enriched = filteredCertificates.map((cert) => {
      const prog = cert.programId ? programsMap[cert.programId] : null;
      const wObj = wingsMap[cert.wingId || prog?.wingId];
      return {
        ...cert,
        template: cert.template || resolveCertificateTemplate(prog, wObj)
      };
    });
    bulkGenerateCertificatesPDF(enriched);
  };

  const currentIssueProg = certForm.programId ? programsMap[certForm.programId] : null;
  const currentIssueWing = wingsMap[certForm.wingId || currentIssueProg?.wingId];
  const currentIssueStudents = useMemo(() => {
    if (currentIssueProg?.registeredStudents?.length > 0) {
      const regIds = new Set(currentIssueProg.registeredStudents.map((r) => r.studentId));
      return [
        ...students.filter((s) => regIds.has(s.id)),
        ...students.filter((s) => !regIds.has(s.id))
      ];
    }
    return students;
  }, [currentIssueProg, students]);

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Results, Prizes & Certificates', 'ഫലങ്ങളും പ്രൈസ് അലോക്കേഷനും സർട്ടിഫിക്കറ്റും')}
        subtitle={tr(
          'Allocate prizes, manage sub committee certifications & customize program templates',
          'സമ്മാനങ്ങൾ, സർട്ടിഫിക്കറ്റുകൾ, പ്രോഗ്രാം ടെംപ്ലേറ്റുകൾ'
        )}
        action={
          segment === 'certificates' && onAddCertificate && canEnterResults ? (
            <button
              type="button"
              onClick={() => openIssueCertSheet(null)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Issue cert', 'നൽകുക')}</span>
            </button>
          ) : null
        }
      />

      <div className="px-4 sm:px-6 space-y-5">
        {toastMsg && (
          <div className="px-4 py-2.5 rounded-[10px] bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-medium">
            {toastMsg}
          </div>
        )}

        {wingSwitcher}

        <SegmentedControl
          layoutIdPrefix="wingResultsSeg"
          value={segment}
          onChange={setSegment}
          options={[
            { id: 'due', label: tr('Prize alloc', 'നൽകാനുള്ളവ'), count: dueList.length },
            { id: 'published', label: tr('Published', 'പ്രസിദ്ധീകരിച്ചവ'), count: publishedList.length },
            { id: 'certificates', label: tr('Certificates', 'സർട്ടിഫിക്കറ്റ്'), count: scopedCertificates.length },
            { id: 'templates', label: tr('Templates', 'ടെംപ്ലേറ്റ്') }
          ]}
        />

        {/* TAB 1: RESULTS DUE / PRIZE ALLOCATION */}
        {segment === 'due' && (
          dueList.length === 0 ? (
            <EmptyState
              icon={Award}
              title={tr('All competition prize allocations are published', 'എല്ലാ ഫലങ്ങളും പ്രസിദ്ധീകരിച്ചു')}
            />
          ) : (
            <Card noPadding divided>
              {dueList.map((prog, idx) => {
                const wing = wingsMap[prog.wingId];
                const hasDraft = Boolean(prog.winnersDraft);
                return (
                  <ListRow
                    key={prog.id || idx}
                    icon={Award}
                    iconTone="amber"
                    title={prog.title}
                    subtitle={[prog.date, wing?.shortName || wing?.name].filter(Boolean).join(' • ')}
                    statusBadge={
                      <Tag variant={hasDraft ? 'teal' : 'warning'}>
                        {hasDraft ? tr('Draft saved', 'ഡ്രാഫ്റ്റ്') : tr('Prize due', 'ഫലം വേണം')}
                      </Tag>
                    }
                    index={idx}
                    onClick={canEnterResults ? () => openEditor(prog) : undefined}
                    showChevron={canEnterResults}
                  />
                );
              })}
            </Card>
          )
        )}

        {/* TAB 2: PUBLISHED PRIZES */}
        {segment === 'published' && (
          publishedList.length === 0 ? (
            <EmptyState
              icon={Award}
              title={tr('No published results yet', 'പ്രസിദ്ധീകരിച്ച ഫലങ്ങൾ ഇല്ല')}
            />
          ) : (
            <Card noPadding divided>
              {publishedList.map((prog, idx) => {
                const wing = wingsMap[prog.wingId];
                const w1 =
                  prog.winners?.firstPlaces ||
                  (prog.winners?.firstPlace ? [prog.winners.firstPlace] : []);
                const firstNames = w1.map((x) => toTitleCase(x.name || x.studentName)).join(', ');
                const firstPrizeNote = w1[0]?.prize ? ` • ${w1[0].prize}` : '';

                return (
                  <ListRow
                    key={prog.id || idx}
                    leading={<MedalIcon rank={1} />}
                    title={prog.title}
                    subtitle={`${firstNames || 'Winners recorded'}${firstPrizeNote}${wing ? ` • ${wing.shortName || wing.name}` : ''}`}
                    statusBadge={<Tag variant="success">{tr('Published', 'പ്രസിദ്ധീകരിച്ചു')}</Tag>}
                    showChevron={false}
                    action={
                      <div className="flex items-center gap-1.5">
                        {canEnterResults && (
                          <button
                            type="button"
                            onClick={() => openIssueCertSheet(prog)}
                            className="px-2.5 py-1.5 rounded-[8px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 text-[#0E7C86] dark:text-teal-300 text-xs font-medium cursor-pointer"
                            title="Issue certificate for this program"
                          >
                            Cert
                          </button>
                        )}
                        {canEnterResults && (
                          <button
                            type="button"
                            onClick={() => openEditor(prog)}
                            className="w-9 h-9 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
                            title="Edit prize allocation"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    }
                    index={idx}
                  />
                );
              })}
            </Card>
          )
        )}

        {/* TAB 3: WING CERTIFICATIONS */}
        {segment === 'certificates' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'winner', label: 'Winners' },
                  { id: 'participation', label: 'Participation' },
                  { id: 'published', label: 'Published' },
                  { id: 'draft', label: 'Drafts' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCertFilter(f.id)}
                    className={`min-h-[34px] px-3 rounded-[9px] text-xs font-medium cursor-pointer ${
                      certFilter === f.id
                        ? 'bg-[#0E7C86] text-white'
                        : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredCertificates.length > 0 && (
                <button
                  type="button"
                  onClick={handleBatchDownload}
                  className="min-h-[36px] px-3 py-1.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#111B2B] text-[#0E7C86] dark:text-teal-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Batch PDF ({filteredCertificates.length})</span>
                </button>
              )}
            </div>

            {filteredCertificates.length === 0 ? (
              <EmptyState
                icon={FileCheck}
                title={tr('No certificates allocated in this sub committee yet', 'സർട്ടിഫിക്കറ്റുകൾ ഒന്നും ഇല്ല')}
                actionLabel={canEnterResults && onAddCertificate ? tr('Issue certificate', 'സർട്ടിഫിക്കറ്റ് നൽകുക') : ''}
                onAction={canEnterResults && onAddCertificate ? () => openIssueCertSheet(null) : undefined}
              />
            ) : (
              <Card noPadding divided>
                {filteredCertificates.map((cert, idx) => {
                  const prog = cert.programId ? programsMap[cert.programId] : null;
                  const wObj = wingsMap[cert.wingId || prog?.wingId];
                  const hasTpl = Boolean(cert.template || prog?.certificateTemplate || wObj?.certificateTemplate);
                  return (
                    <ListRow
                      key={cert.id || idx}
                      icon={FileCheck}
                      iconTone={cert.place ? 'amber' : 'teal'}
                      title={`${toTitleCase(cert.studentName)} • ${cert.awardTitle}`}
                      subtitle={[
                        cert.programTitle || wObj?.shortName || wObj?.name,
                        cert.prizeLabel,
                        hasTpl ? 'Custom template' : 'Standard template'
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                      statusBadge={
                        <Tag variant={cert.isPublished !== false ? 'success' : 'warning'}>
                          {cert.isPublished !== false ? 'Published' : 'Draft'}
                        </Tag>
                      }
                      showChevron={false}
                      action={
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadCert(cert)}
                            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0E7C86] cursor-pointer"
                            title="Download PDF with program template"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCertPNG(cert)}
                            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0E7C86] cursor-pointer"
                            title="Download PNG with custom template"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                          </button>
                          {canPublishResults && onTogglePublishCertificate && (
                            <button
                              type="button"
                              onClick={() => onTogglePublishCertificate(cert.id, actorName)}
                              className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 cursor-pointer"
                              title={cert.isPublished !== false ? 'Unpublish' : 'Publish to student'}
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canEnterResults && onDeleteCertificate && (
                            <button
                              type="button"
                              onClick={() => onDeleteCertificate(cert.id, actorName)}
                              className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#DC2626] cursor-pointer"
                              title="Delete certificate"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      }
                      index={idx}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {/* TAB 4: PER-WING & PER-PROGRAM CERTIFICATE TEMPLATES */}
        {segment === 'templates' && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <SectionHeader
                title={tr('Sub committee default certificate templates', 'സബ് കമ്മിറ്റി അടിസ്ഥാന സർട്ടിഫിക്കറ്റ് ടെംപ്ലേറ്റുകൾ')}
                subtitle={tr('Applied to all programs unless overridden per program', 'പ്രത്യേക പ്രോഗ്രാം ടെംപ്ലേറ്റ് ഇല്ലെങ്കിൽ ഉപയോഗിക്കുന്നത്')}
              />
              <Card noPadding divided>
                {(selectedWingId === 'all' ? wings : wings.filter((w) => w.id === selectedWingId)).map(
                  (w, idx) => (
                    <ListRow
                      key={w.id || idx}
                      icon={Layers}
                      iconTone="teal"
                      title={w.name}
                      subtitle={
                        w.certificateTemplate
                          ? `Template set (${w.certificateTemplate.style || 'custom'})${w.certificateTemplate.backgroundDataUrl ? ' • Custom background' : ''}`
                          : 'Using MUSF standard certificate frame'
                      }
                      statusBadge={
                        w.certificateTemplate ? <Tag variant="teal">Customized</Tag> : <Tag variant="grey">Default</Tag>
                      }
                      onClick={() =>
                        setTemplateTarget({
                          kind: 'wing',
                          targetObj: w,
                          wingObj: w
                        })
                      }
                      index={idx}
                    />
                  )
                )}
              </Card>
            </div>

            <div className="space-y-2.5">
              <SectionHeader
                title={tr('Program-wise certificate templates', 'ഓരോ പ്രോഗ്രാമിനും പ്രത്യേക ടെംപ്ലേറ്റുകൾ')}
                count={nonMeetingPrograms.length}
              />
              {nonMeetingPrograms.length === 0 ? (
                <EmptyState
                  icon={FileCheck}
                  title={tr('Add programs first to assign program-specific certificate templates', 'പ്രോഗ്രാമുകൾ ചേർക്കുക')}
                />
              ) : (
                <Card noPadding divided>
                  {nonMeetingPrograms.map((p, idx) => {
                    const wObj = wingsMap[p.wingId];
                    const hasCustom = Boolean(p.certificateTemplate);
                    return (
                      <ListRow
                        key={p.id || idx}
                        icon={Eye}
                        iconTone={hasCustom ? 'amber' : 'grey'}
                        title={p.title}
                        subtitle={[
                          wObj?.shortName || wObj?.name,
                          hasCustom
                            ? `${p.certificateTemplate.style || 'custom'}${p.certificateTemplate.backgroundDataUrl ? ' + Image' : ''}`
                            : 'Inherits wing default'
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                        statusBadge={
                          hasCustom ? <Tag variant="teal">Program template</Tag> : null
                        }
                        onClick={() =>
                          setTemplateTarget({
                            kind: 'program',
                            targetObj: p,
                            wingObj: wObj
                          })
                        }
                        index={idx}
                      />
                    );
                  })}
                </Card>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Prize Allocation & Results Sheet */}
      <Sheet
        isOpen={Boolean(editingProg)}
        onClose={() => setEditingProg(null)}
        title={editingProg?.title ? `Prize allocation • ${editingProg.title}` : 'Prize allocation'}
        subtitle={tr('Assign winners, points, prizes & ties', 'സ്ഥാനവും പോയിന്റും സമ്മാനവും നൽകുക')}
        footer={
          <div className="flex gap-2">
            {canEnterResults && (
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="flex-1 min-h-[44px] py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-100 text-[13px] font-medium cursor-pointer"
              >
                {tr('Save draft', 'ഡ്രാഫ്റ്റ്')}
              </button>
            )}
            {canPublishResults && (
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="flex-1 min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
              >
                {tr('Publish prizes', 'പ്രസിദ്ധീകരിക്കുക')}
              </button>
            )}
          </div>
        }
      >
        {editingProg && (
          <div className="space-y-4 text-[13px]">
            {[
              { label: '1st place', key: 'first', list: firstIds, setList: setFirstIds },
              { label: '2nd place', key: 'second', list: secondIds, setList: setSecondIds },
              { label: '3rd place', key: 'third', list: thirdIds, setList: setThirdIds },
              { label: 'Special Jury / Consolation', key: 'jury', list: juryIds, setList: setJuryIds }
            ].map((tier) => (
              <div key={tier.key} className="space-y-2 p-3 rounded-[12px] border border-[#E2E8F0] dark:border-white/[0.08]">
                <SectionHeader title={`${tier.label} (ties allowed)`} count={tier.list.length} />

                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={pointsConfig[tier.key]}
                    onChange={(e) =>
                      setPointsConfig((prev) => ({ ...prev, [tier.key]: Number(e.target.value) || 0 }))
                    }
                    placeholder="Points"
                    className="px-2.5 py-2 min-h-[38px] rounded-[8px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-xs"
                  />
                  <input
                    type="text"
                    value={prizeLabels[tier.key]}
                    onChange={(e) =>
                      setPrizeLabels((prev) => ({ ...prev, [tier.key]: e.target.value }))
                    }
                    placeholder="Prize (e.g. Medal / ₹500 / Trophy)"
                    className="col-span-2 px-2.5 py-2 min-h-[38px] rounded-[8px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-xs"
                  />
                </div>

                {participantOptions.length === 0 ? (
                  <EmptyState title="No participants registered yet" />
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                    {participantOptions.map((opt) => {
                      const active = tier.list.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleIdInRank(tier.setList, opt.id)}
                          className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer border ${
                            active
                              ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                              : 'bg-slate-50 dark:bg-white/[0.04] border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200'
                          }`}
                        >
                          {toTitleCase(opt.name)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {onAddCertificate && canPublishResults && (
              <label className="flex items-center gap-2 p-3 rounded-[10px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 text-xs font-medium text-[#0E7C86] dark:text-teal-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoIssueCerts}
                  onChange={(e) => setAutoIssueCerts(e.target.checked)}
                />
                <span>
                  Automatically issue winner certificates on Publish (using{' '}
                  {editingProg.certificateTemplate ? 'program template' : 'wing template'})
                </span>
              </label>
            )}

            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Remarks (optional)', 'കുറിപ്പ് (ഓപ്ഷണൽ)')}
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Judge remarks or prize allocation notes..."
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
          </div>
        )}
      </Sheet>

      {/* Manual Issue Wing Certificate Sheet */}
      <Sheet
        isOpen={issueCertOpen}
        onClose={() => setIssueCertOpen(false)}
        title="Issue wing certificate"
        subtitle="Automatically applies program or wing certificate template"
      >
        <form onSubmit={handleSaveManualCertificate} className="space-y-3 text-[13px]">
          <div className="space-y-1">
            <label className="text-xs text-slate-500">Wing program</label>
            <select
              value={certForm.programId}
              onChange={(e) => {
                const pId = e.target.value;
                const progObj = programsMap[pId];
                const wId = progObj?.wingId || certForm.wingId;
                const placePrefix = certForm.category === 'WING_WINNER' ? `${certForm.place} Prize — ` : 'Participation — ';
                setCertForm((prev) => ({
                  ...prev,
                  programId: pId,
                  wingId: wId,
                  awardTitle: `${placePrefix}${progObj?.title || wingsMap[wId]?.shortName || 'Wing'}`,
                  issueDate: progObj?.date || prev.issueDate
                }));
              }}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">General Wing Merit (No specific program)</option>
              {nonMeetingPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({wingsMap[p.wingId]?.shortName || p.wingId})
                </option>
              ))}
            </select>
            <div className="text-[11px] text-[#0E7C86] dark:text-teal-300">
              Template:{' '}
              {currentIssueProg?.certificateTemplate
                ? `Custom template for "${currentIssueProg.title}"`
                : currentIssueWing?.certificateTemplate
                  ? `${currentIssueWing.shortName || currentIssueWing.name} default template`
                  : 'Standard MUSF template'}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-500">Student recipient</label>
            <select
              required
              value={certForm.studentId}
              onChange={(e) => setCertForm({ ...certForm, studentId: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Choose student...</option>
              {currentIssueStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {toTitleCase(s.name)} ({s.cicNo || '—'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={certForm.category}
              onChange={(e) => {
                const cat = e.target.value;
                const subj = currentIssueProg?.title || currentIssueWing?.shortName || 'Wing';
                setCertForm((prev) => ({
                  ...prev,
                  category: cat,
                  awardTitle:
                    cat === 'WING_WINNER'
                      ? `${prev.place || '1st'} Prize — ${subj}`
                      : cat === 'WING_PARTICIPATION'
                        ? `Certificate of Participation — ${subj}`
                        : `Wing Merit Award — ${subj}`
                }));
              }}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="WING_WINNER">Winner / Prize</option>
              <option value="WING_PARTICIPATION">Participation</option>
              <option value="WING_MERIT">Special Merit</option>
            </select>

            {certForm.category === 'WING_WINNER' ? (
              <select
                value={certForm.place}
                onChange={(e) => {
                  const pl = e.target.value;
                  const subj = currentIssueProg?.title || currentIssueWing?.shortName || 'Wing';
                  setCertForm((prev) => ({
                    ...prev,
                    place: pl,
                    awardTitle: `${pl} Prize — ${subj}`
                  }));
                }}
                className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              >
                <option value="1st">1st Prize</option>
                <option value="2nd">2nd Prize</option>
                <option value="3rd">3rd Prize</option>
                <option value="Special Jury">Special Jury</option>
              </select>
            ) : (
              <input
                type="date"
                value={certForm.issueDate}
                onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })}
                className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            )}
          </div>

          <input
            type="text"
            required
            value={certForm.awardTitle}
            onChange={(e) => setCertForm({ ...certForm, awardTitle: e.target.value })}
            placeholder="Certificate award title"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <input
            type="text"
            value={certForm.prizeLabel}
            onChange={(e) => setCertForm({ ...certForm, prizeLabel: e.target.value })}
            placeholder="Prize detail (optional, e.g. Trophy / Cash ₹500)"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <textarea
            rows={2}
            value={certForm.citation}
            onChange={(e) => setCertForm({ ...certForm, citation: e.target.value })}
            placeholder="Custom citation (leave blank to auto-fill from template)"
            className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={certForm.isPublished}
              onChange={(e) => setCertForm({ ...certForm, isPublished: e.target.checked })}
            />
            <span>Publish immediately to student portal</span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium cursor-pointer"
          >
            Issue &amp; save certificate
          </button>
        </form>
      </Sheet>

      {/* Per-Wing or Per-Program Certificate Template Designer Sheet */}
      <CertificateTemplateEditorSheet
        key={templateTarget ? `${templateTarget.kind}_${templateTarget.targetObj?.id}` : 'closed'}
        isOpen={Boolean(templateTarget)}
        onClose={() => setTemplateTarget(null)}
        title={
          templateTarget?.kind === 'program'
            ? `Program template • ${templateTarget.targetObj?.title}`
            : `Sub committee template • ${templateTarget?.targetObj?.name}`
        }
        subtitle={
          templateTarget?.kind === 'program'
            ? 'Overrides sub committee template for certificates in this program'
            : 'Default certificate design for this sub committee'
        }
        wingName={templateTarget?.wingObj?.name || templateTarget?.targetObj?.name || 'Sub committee'}
        programTitle={
          templateTarget?.kind === 'program' ? templateTarget.targetObj?.title : ''
        }
        initialTemplate={templateTarget?.targetObj?.certificateTemplate || null}
        onSave={(tpl) => {
          if (!templateTarget) return;
          if (templateTarget.kind === 'program') {
            onUpdateProgram?.(templateTarget.targetObj.id, { certificateTemplate: tpl }, actorName);
            showToast(`Saved custom certificate template for "${templateTarget.targetObj.title}"`);
          } else {
            onUpdateWing?.(templateTarget.targetObj.id, { certificateTemplate: tpl }, actorName);
            showToast(`Saved default wing template for "${templateTarget.targetObj.name}"`);
          }
        }}
        onResetToDefault={
          templateTarget?.targetObj?.certificateTemplate
            ? () => {
                if (templateTarget.kind === 'program') {
                  onUpdateProgram?.(
                    templateTarget.targetObj.id,
                    { certificateTemplate: null },
                    actorName
                  );
                } else {
                  onUpdateWing?.(
                    templateTarget.targetObj.id,
                    { certificateTemplate: null },
                    actorName
                  );
                }
                showToast('Reset certificate template to default');
              }
            : null
        }
      />

      <ConfirmDialog
        isOpen={Boolean(pendingNotifyResults)}
        onClose={() => setPendingNotifyResults(null)}
        onConfirm={() => {
          if (pendingNotifyResults) {
            sendNotification?.(
              'all',
              `Results Published: ${pendingNotifyResults.title}`,
              `Official results declared for ${pendingNotifyResults.title} (${pendingNotifyResults.wingName}).${pendingNotifyResults.firstNames ? ` 1st Prize: ${pendingNotifyResults.firstNames}.` : ''}`,
              'result',
              {
                wingId: pendingNotifyResults.wingId,
                programId: pendingNotifyResults.programId,
                linkTab: 'prizes',
                audience: 'all',
                isGeneral: true
              }
            );
            setPendingNotifyResults(null);
          }
        }}
        title="Send notification to all?"
        message={`Results for "${pendingNotifyResults?.title || 'this program'}" have been published. Would you like to send a notification to all students?`}
        confirmLabel="OK / Send"
        cancelLabel="No / Skip"
      />
    </div>
  );
};

export default WingResultsScreen;
