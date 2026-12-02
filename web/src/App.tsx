import { useEffect, useState } from 'react';
import { DossierDetailDrawer } from './components/DossierDetailDrawer';
import { DashboardView } from './components/DashboardView';
import { LayoutShell } from './components/LayoutShell';
import { NewSurveyView } from './components/NewSurveyView';
import { PublicVerificationView } from './components/PublicVerificationView';
import { SecurityCentreView } from './components/SecurityCentreView';
import { SurveyDossiersView } from './components/SurveyDossiersView';
import { VerificationCentreView } from './components/VerificationCentreView';
import { INITIAL_ACTIVITY, INITIAL_DOSSIERS } from './data/sampleDossiers';
import {
  ActivityEvent,
  ChainIdentity,
  CoordinateSystemCode,
  NavigationSection,
  RecipientRole,
  SurveyBeacon,
  SurveyDossier,
  VerificationOutcome,
} from './types/survey';
import { DEMO_ADDRESS, getChainIdentity, sealDossier } from './lib/qore';
import { runDeterministicValidation } from './utils/validation';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavigationSection>('dashboard');
  const [dossiers, setDossiers] = useState<SurveyDossier[]>(INITIAL_DOSSIERS);
  const [activity, setActivity] = useState<ActivityEvent[]>(INITIAL_ACTIVITY);
  const [selectedDossierId, setSelectedDossierId] = useState<string>(INITIAL_DOSSIERS[0].id);
  const [drawerDossierId, setDrawerDossierId] = useState<string | null>(null);
  const [dossierListFilter, setDossierListFilter] = useState<VerificationOutcome | 'ALL'>('ALL');
  const [publicLookupRef, setPublicLookupRef] = useState<string>('');
  const [chainIdentity, setChainIdentity] = useState<ChainIdentity | null>(null);
  const [identityLoading, setIdentityLoading] = useState(true);

  const refreshChainIdentity = async () => {
    setIdentityLoading(true);
    try {
      setChainIdentity(await getChainIdentity(DEMO_ADDRESS));
    } finally {
      setIdentityLoading(false);
    }
  };

  useEffect(() => {
    void refreshChainIdentity();
  }, []);

  const drawerDossier = dossiers.find((d) => d.id === drawerDossierId) ?? null;

  const handleNavigate = (section: NavigationSection) => {
    if (section === 'dossiers') {
      setDossierListFilter('ALL');
    }
    setActiveSection(section);
  };

  const handleFilterDossiersFromDashboard = (status: VerificationOutcome | 'ALL') => {
    setDossierListFilter(status);
    setActiveSection('dossiers');
  };

  const handleCreateDossier = (newDossier: SurveyDossier) => {
    setDossiers((prev) => [newDossier, ...prev]);
    setSelectedDossierId(newDossier.id);
    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        timestamp: newDossier.uploadedAt,
        surveyReference: newDossier.surveyReference,
        dossierId: newDossier.id,
        action: `Dossier created (${newDossier.fileFormat}) and evaluated in Verification Centre`,
        actor: newDossier.licensedSurveyor || 'Surveyor Workspace',
        outcome: newDossier.validation.overallStatus,
      },
      ...prev,
    ]);
    setActiveSection('verification');
  };

  const handleRerunValidation = (dossierId: string) => {
    const target = dossiers.find((d) => d.id === dossierId);
    if (!target) return;

    const updatedValidation = runDeterministicValidation({
      surveyReference: target.surveyReference,
      projectName: target.projectName,
      locationLabel: target.locationLabel,
      revision: target.revision,
      crs: target.crs,
      licensedSurveyor: target.licensedSurveyor,
      parcelIdentifier: target.parcelIdentifier,
      fileFormat: target.fileFormat,
      beacons: target.beacons,
      surveyorReviewConfirmed: target.surveyorReviewConfirmed,
      surveyorReviewedBy: target.surveyorReviewedBy,
    });

    setDossiers((prev) =>
      prev.map((d) =>
        d.id === dossierId
          ? {
              ...d,
              validation: updatedValidation,
              qoreSeal: {
                ...d.qoreSeal,
                encryptionStatus: 'Payload Structured — Awaiting QoreSeal',
                sealed: undefined,
                integrityStatus:
                  updatedValidation.overallStatus === 'VERIFIED'
                    ? 'Deterministic Schema Checked'
                    : 'Awaiting Cryptographic Digest',
              },
            }
          : d
      )
    );

    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        timestamp: updatedValidation.evaluatedAt,
        surveyReference: target.surveyReference,
        dossierId: target.id,
        action: `Deterministic validation re-run (${updatedValidation.overallStatus})`,
        actor: target.licensedSurveyor || 'Surveyor Workspace',
        outcome: updatedValidation.overallStatus,
      },
      ...prev,
    ]);
  };

  const handleUpdateAndRevalidate = (
    dossierId: string,
    updates: {
      surveyReference: string;
      projectName: string;
      locationLabel: string;
      revision: string;
      crs: CoordinateSystemCode;
      licensedSurveyor: string;
      parcelIdentifier: string;
      beacons: SurveyBeacon[];
    }
  ) => {
    const target = dossiers.find((d) => d.id === dossierId);
    if (!target) return;

    // Changing fields/coordinates clears prior surveyor confirmation and requires fresh explicit review
    const updatedValidation = runDeterministicValidation({
      surveyReference: updates.surveyReference.trim(),
      projectName: updates.projectName.trim(),
      locationLabel: updates.locationLabel.trim(),
      revision: updates.revision.trim(),
      crs: updates.crs,
      licensedSurveyor: updates.licensedSurveyor.trim(),
      parcelIdentifier: updates.parcelIdentifier.trim(),
      fileFormat: target.fileFormat,
      beacons: updates.beacons,
      surveyorReviewConfirmed: false,
    });

    const nextRevision = updates.revision.trim() || target.revision;

    setDossiers((prev) =>
      prev.map((d) =>
        d.id === dossierId
          ? {
              ...d,
              surveyReference: updates.surveyReference.trim() || d.surveyReference,
              projectName: updates.projectName.trim() || d.projectName,
              locationLabel: updates.locationLabel.trim() || d.locationLabel,
              revision: nextRevision,
              sourceDocument: {
                ...d.sourceDocument,
                associatedRevision: nextRevision,
              },
              crs: updates.crs,
              licensedSurveyor: updates.licensedSurveyor.trim(),
              parcelIdentifier: updates.parcelIdentifier.trim(),
              beacons: updates.beacons,
              surveyorReviewConfirmed: false,
              surveyorReviewedAt: undefined,
              surveyorReviewedBy: undefined,
              validation: updatedValidation,
              qoreSeal: {
                ...d.qoreSeal,
                encryptionStatus: 'Payload Structured — Awaiting QoreSeal',
                sealed: undefined,
                integrityStatus:
                  updatedValidation.overallStatus === 'VERIFIED'
                    ? 'Deterministic Schema Checked'
                    : 'Awaiting Cryptographic Digest',
              },
            }
          : d
      )
    );

    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        timestamp: updatedValidation.evaluatedAt,
        surveyReference: updates.surveyReference.trim() || target.surveyReference,
        dossierId: target.id,
        action: `Dossier fields/coordinates updated and re-validated (${updatedValidation.overallStatus})`,
        actor: updates.licensedSurveyor.trim() || target.licensedSurveyor || 'Surveyor Workspace',
        outcome: updatedValidation.overallStatus,
      },
      ...prev,
    ]);
  };

  const handleConfirmSurveyorReview = (dossierId: string) => {
    const target = dossiers.find((d) => d.id === dossierId);
    if (!target) return;
    const nowUtc = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    const reviewer = target.licensedSurveyor || 'Licensed Surveyor';

    const updatedValidation = runDeterministicValidation({
      surveyReference: target.surveyReference,
      projectName: target.projectName,
      locationLabel: target.locationLabel,
      revision: target.revision,
      crs: target.crs,
      licensedSurveyor: target.licensedSurveyor,
      parcelIdentifier: target.parcelIdentifier,
      fileFormat: target.fileFormat,
      beacons: target.beacons,
      surveyorReviewConfirmed: true,
      surveyorReviewedBy: reviewer,
    });

    setDossiers((prev) =>
      prev.map((d) =>
        d.id === dossierId
          ? {
              ...d,
              surveyorReviewConfirmed: true,
              surveyorReviewedAt: nowUtc,
              surveyorReviewedBy: reviewer,
              validation: updatedValidation,
              qoreSeal: {
                ...d.qoreSeal,
                encryptionStatus: 'Payload Structured — Awaiting QoreSeal',
                sealed: undefined,
                integrityStatus:
                  updatedValidation.overallStatus === 'VERIFIED'
                    ? 'Deterministic Schema Checked'
                    : 'Awaiting Cryptographic Digest',
              },
            }
          : d
      )
    );

    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        timestamp: nowUtc,
        surveyReference: target.surveyReference,
        dossierId: target.id,
        action: `Explicit licensed surveyor review confirmed (${updatedValidation.overallStatus})`,
        actor: reviewer,
        outcome: updatedValidation.overallStatus,
      },
      ...prev,
    ]);
  };

  const handleSealDossier = async (dossierId: string) => {
    const target = dossiers.find((d) => d.id === dossierId);
    if (!target) throw new Error('Dossier not found');

    const sealed = await sealDossier({
      address: DEMO_ADDRESS,
      protectedPayload: {
        schema: 'surveyseal.dossier.v1',
        surveyReference: target.surveyReference,
        projectName: target.projectName,
        locationLabel: target.locationLabel,
        crs: target.crs,
        revision: target.revision,
        parcelIdentifier: target.parcelIdentifier,
        licensedSurveyor: target.licensedSurveyor,
        surveyorLicenceNo: target.surveyorLicenceNo,
        landownerConfidentialName: target.landownerConfidentialName,
        beacons: target.beacons,
        sourceDocumentSha256: target.sourceDocument.sha256Hash,
        notes: target.notes,
      },
      publicMetadata: {
        surveyReference: target.surveyReference,
        publicMunicipality: target.publicMunicipality,
        revision: target.revision,
        validationStatus: target.validation.overallStatus,
        surveyorReviewConfirmed: target.surveyorReviewConfirmed,
        sourceDocumentSha256: target.sourceDocument.sha256Hash,
      },
    });

    setDossiers((prev) =>
      prev.map((d) =>
        d.id === dossierId
          ? {
              ...d,
              qoreSeal: {
                ...d.qoreSeal,
                encryptionStatus: 'Sealed — QoreSeal Envelope (ML-KEM-1024)',
                integrityStatus: 'QoreSeal Envelope Digest Computed (SHA-256)',
                sealed,
              },
            }
          : d
      )
    );

    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        timestamp: sealed.sealedAt,
        surveyReference: target.surveyReference,
        dossierId,
        action: `QoreSeal envelope sealed to ML-KEM-1024 key (${sealed.bytes} bytes, SHA-256 ${sealed.envelopeSha256.slice(0, 16)}…)`,
        actor: target.licensedSurveyor || 'Surveyor Workspace',
        outcome: target.validation.overallStatus,
      },
      ...prev,
    ]);
  };

  const handleToggleRecipient = (dossierId: string, role: RecipientRole) => {
    setDossiers((prev) =>
      prev.map((d) => {
        if (d.id !== dossierId) return d;
        return {
          ...d,
          recipients: d.recipients.map((r) =>
            r.role === role ? { ...r, enabled: !r.enabled } : r
          ),
        };
      })
    );
  };

  const handleNavigateFromDrawer = (section: NavigationSection, dossierId: string) => {
    const target = dossiers.find((d) => d.id === dossierId);
    setSelectedDossierId(dossierId);
    if (section === 'public-verification' && target) {
      setPublicLookupRef(target.surveyReference);
    }
    setDrawerDossierId(null);
    setActiveSection(section);
  };

  return (
    <LayoutShell
      activeSection={activeSection}
      onNavigate={handleNavigate}
      chainIdentity={chainIdentity}
      identityLoading={identityLoading}
      onRefreshIdentity={() => void refreshChainIdentity()}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          dossiers={dossiers}
          activity={activity}
          onNavigate={handleNavigate}
          onFilterDossiers={handleFilterDossiersFromDashboard}
          onOpenDossier={(dossier) => setDrawerDossierId(dossier.id)}
        />
      )}

      {activeSection === 'dossiers' && (
        <SurveyDossiersView
          key={dossierListFilter}
          dossiers={dossiers}
          initialFilter={dossierListFilter}
          onOpenDossier={(dossier) => setDrawerDossierId(dossier.id)}
          onCreateNew={() => handleNavigate('new-survey')}
        />
      )}

      {activeSection === 'new-survey' && (
        <NewSurveyView
          onCreateDossier={handleCreateDossier}
          onCancel={() => handleNavigate('dashboard')}
        />
      )}

      {activeSection === 'verification' && (
        <VerificationCentreView
          dossiers={dossiers}
          selectedDossierId={selectedDossierId}
          onSelectDossier={setSelectedDossierId}
          onRerunValidation={handleRerunValidation}
          onUpdateAndRevalidate={handleUpdateAndRevalidate}
          onConfirmSurveyorReview={handleConfirmSurveyorReview}
          onNavigate={handleNavigate}
        />
      )}

      {activeSection === 'security' && (
        <SecurityCentreView
          dossiers={dossiers}
          selectedDossierId={selectedDossierId}
          onSelectDossier={setSelectedDossierId}
          onToggleRecipient={handleToggleRecipient}
          chainIdentity={chainIdentity}
          identityLoading={identityLoading}
          onSealDossier={handleSealDossier}
        />
      )}

      {activeSection === 'public-verification' && (
        <PublicVerificationView
          key={publicLookupRef}
          dossiers={dossiers}
          initialReference={publicLookupRef}
        />
      )}

      <DossierDetailDrawer
        dossier={drawerDossier}
        onClose={() => setDrawerDossierId(null)}
        onNavigateToSection={handleNavigateFromDrawer}
      />
    </LayoutShell>
  );
}
