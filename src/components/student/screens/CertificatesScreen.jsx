import React, { useState, useMemo } from 'react';
import { FileCheck, Download, CheckCircle2, Image as ImageIcon } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SegmentedControl,
  SectionHeader,
  EmptyState
} from '@/components/ui';
import { generateCertificatePDF, downloadCertificatePNG } from '../../../utils/certificate';
import { triggerPrizeConfetti } from '@/utils/motion';
import { useLanguage } from '../../../context/LanguageContext';

export const CertificatesScreen = ({
  student,
  certificates = [],
  cl,
  team,
  embedded = false,
  onBack
}) => {
  const { tr } = useLanguage();
  const [filter, setFilter] = useState('all');
  const [downloadingId, setDownloadingId] = useState(null);

  const meritCount = useMemo(
    () => certificates.filter((c) => c.category === 'WING_WINNER' || c.place || c.rank).length,
    [certificates]
  );
  const participationCount = useMemo(
    () => certificates.filter((c) => !c.place && !c.rank).length,
    [certificates]
  );

  const filteredCerts = useMemo(() => {
    return (certificates || []).filter((c) => {
      if (filter === 'merit') return c.category === 'WING_WINNER' || c.rank || c.place || c.type === 'merit';
      if (filter === 'participation') return c.type === 'participation' || (!c.rank && !c.place);
      return true;
    });
  }, [certificates, filter]);

  const buildCertPayload = (cert) => ({
    ...cert,
    studentName: cert.studentName || student?.name || 'Student',
    cicNo: cert.cicNo || student?.cicNo || '',
    className: cert.className || cl?.name || student?.className || 'Class',
    teamName: cert.teamName || team?.name || student?.teamName || 'House Team',
    awardTitle: cert.awardTitle || cert.title || cert.programTitle || 'Merit Certificate',
    wingName:
      cert.wingName ||
      cert.wingShortName ||
      (cert.category?.includes('WING') ? 'Union Wing' : 'MUSF Union'),
    programTitle: cert.programTitle || cert.title || '',
    place:
      cert.place ||
      (cert.rank === 1 ? '1st' : cert.rank === 2 ? '2nd' : cert.rank === 3 ? '3rd' : ''),
    issueDate:
      cert.issueDate || cert.issuedDate || cert.createdAt || new Date().toISOString().slice(0, 10),
    citation:
      cert.citation ||
      `Awarded with distinction for commendable achievement under ${cert.wingName || 'the Students Union'}.`
  });

  const handleDownload = async (cert) => {
    setDownloadingId(cert.id);
    try {
      generateCertificatePDF(buildCertPayload(cert));
      triggerPrizeConfetti();
    } catch (err) {
      console.error('Certificate generation error:', err);
    } finally {
      setTimeout(() => setDownloadingId(null), 900);
    }
  };

  const handleDownloadPNG = async (cert) => {
    setDownloadingId(`${cert.id}-png`);
    try {
      await downloadCertificatePNG(buildCertPayload(cert));
      triggerPrizeConfetti();
    } catch (err) {
      console.error('Certificate PNG generation error:', err);
    } finally {
      setTimeout(() => setDownloadingId(null), 900);
    }
  };

  const content = (
    <div className="space-y-5">
      <SegmentedControl
        layoutIdPrefix="certFilterSeg"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: tr('All', 'എല്ലാം'), count: certificates.length },
          { id: 'merit', label: tr('Merit', 'മെറിറ്റ്'), count: meritCount },
          { id: 'participation', label: tr('Participation', 'പങ്കാളിത്തം'), count: participationCount }
        ]}
      />

      <div className="space-y-2.5">
        <SectionHeader
          title={tr('Verified certificates', 'സാക്ഷ്യപ്പെടുത്തിയ സർട്ടിഫിക്കറ്റുകൾ')}
          count={filteredCerts.length}
        />

        {filteredCerts.length === 0 ? (
          <EmptyState
            icon={FileCheck}
            title={tr('No certificates available in this category', 'ഈ വിഭാഗത്തിൽ സർട്ടിഫിക്കറ്റുകൾ ഇല്ല')}
          />
        ) : (
          <Card noPadding divided>
            {filteredCerts.map((cert, idx) => {
              const isDownloading = downloadingId === cert.id;
              const isMerit = cert.place || cert.rank || cert.category === 'WING_WINNER';

              return (
                <ListRow
                  key={cert.id || idx}
                  icon={FileCheck}
                  iconTone={isMerit ? 'amber' : 'teal'}
                  title={cert.awardTitle || cert.title || 'Certificate of Merit'}
                  subtitle={[cert.wingName || 'MUSF Union', cert.issueDate || 'Recent'].join(' • ')}
                  tags={[
                    <Tag key="type" variant={isMerit ? 'warning' : 'teal'}>
                      {cert.place ? `${cert.place} prize` : isMerit ? 'Merit' : 'Participation'}
                    </Tag>
                  ]}
                  showChevron={false}
                  action={
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isDownloading}
                        onClick={() => handleDownload(cert)}
                        className="px-2.5 py-1.5 rounded-[8px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {isDownloading ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>{isDownloading ? tr('Ready', 'തയ്യാർ') : tr('PDF', 'പിഡിഎഫ്')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingId === `${cert.id}-png`}
                        onClick={() => handleDownloadPNG(cert)}
                        className="px-2.5 py-1.5 rounded-[8px] border border-[#0E7C86] text-[#0E7C86] hover:bg-teal-50 dark:hover:bg-teal-950/30 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        title="Download PNG Certificate"
                      >
                        {downloadingId === `${cert.id}-png` ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <ImageIcon className="w-3.5 h-3.5" />
                        )}
                        <span>{downloadingId === `${cert.id}-png` ? tr('Ready', 'തയ്യാർ') : 'PNG'}</span>
                      </button>
                    </div>
                  }
                  index={idx}
                />
              );
            })}
          </Card>
        )}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Certificates', 'സർട്ടിഫിക്കറ്റുകൾ')}
        subtitle={tr('Official credentials and merit records', 'ഔദ്യോഗിക അംഗീകാര രേഖകൾ')}
        onBack={onBack}
      />
      <div className="px-4 sm:px-6">{content}</div>
    </div>
  );
};

export default CertificatesScreen;
