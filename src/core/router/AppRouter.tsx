import React from 'react';
import { Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { UserRole } from '../auth/UserRole';
import { AppConfig } from '../config/appConfig';
import { RouteRoles } from './routeRoles';
import SplashScreen from '../../features/auth/SplashScreen';
import PhoneLoginScreen from '../../features/auth/PhoneLoginScreen';
import AppNavShell from '../../shared/layouts/AppNavShell';

import ParentHomeScreen from '../../features/parent/screens/ParentHomeScreen';
import ChildDetailScreen from '../../features/parent/screens/ChildDetailScreen';
import FamilyMembersScreen from '../../features/family/screens/FamilyMembersScreen';
import RoutineTaskDetailScreen from '../../features/tasks/screens/RoutineTaskDetailScreen';
import { VaccinationAddScreen, VaccinationDetailScreen } from '../../features/medical/screens/VaccinationScreens';
import SafeZoneDetailScreen from '../../features/safety/screens/SafeZoneDetailScreen';
import { FeedbackDetailScreen as TeacherFeedbackDetailScreen, FeedbackEditScreen } from '../../features/teacher/screens/FeedbackScreens';
import { RewardAddScreen, RewardDetailScreen, RewardEditScreen } from '../../features/parent/screens/RewardScreens';
import { GoalAddScreen, GoalDetailScreen, GoalEditScreen } from '../../features/family/screens/GoalScreens';
import { MemberDetailScreen, MemberEditScreen, MemberPinScreen } from '../../features/family/screens/MemberScreens';
import AddMemberScreen from '../../features/family/screens/AddMemberScreen';
import TeacherHomeScreen from '../../features/teacher/screens/TeacherHomeScreen';
import AttendanceMarkingScreen from '../../features/teacher/screens/AttendanceMarkingScreen';
import CreateSessionScreen from '../../features/teacher/screens/CreateSessionScreen';
import FeedbackSubmissionScreen from '../../features/teacher/screens/FeedbackSubmissionScreen';
import FeedbackHistoryScreen from '../../features/teacher/screens/FeedbackHistoryScreen';
import FeedbackInboxScreen from '../../features/parent/screens/FeedbackInboxScreen';
import FeedbackDetailScreen from '../../features/parent/screens/FeedbackDetailScreen';
import RoutineBuilderScreen from '../../features/tasks/screens/RoutineBuilderScreen';
import AddTaskScreen from '../../features/tasks/screens/AddTaskScreen';
import ChildHomeScreen from '../../features/child/screens/ChildHomeScreen';
import TaskDetailScreen from '../../features/child/screens/TaskDetailScreen';
import VerificationQueueScreen from '../../features/parent/screens/VerificationQueueScreen';
import CoinsRewardsScreen from '../../features/child/screens/CoinsRewardsScreen';
import MyScoresScreen from '../../features/child/screens/MyScoresScreen';
import RewardShopScreen from '../../features/parent/screens/RewardShopScreen';
import FamilyCalendarScreen from '../../features/calendar/screens/FamilyCalendarScreen';
import CreateEventScreen from '../../features/calendar/screens/CreateEventScreen';
import EventDetailScreen from '../../features/calendar/screens/EventDetailScreen';
import ChildFamilyScreen from '../../features/child/screens/ChildFamilyScreen';
import FamilyGoalsScreen from '../../features/family/screens/FamilyGoalsScreen';
import FamilyLedgerScreen from '../../features/family/screens/FamilyLedgerScreen';
import ElderHomeScreen from '../../features/elder/screens/ElderHomeScreen';
import ElderSendAppreciationScreen from '../../features/elder/screens/ElderSendAppreciationScreen';
import ElderSettingsScreen from '../../features/elder/screens/ElderSettingsScreen';
import AdminDashboardScreen from '../../features/admin/screens/AdminDashboardScreen';
import FamilyManagementScreen from '../../features/admin/screens/FamilyManagementScreen';
import { AdminAddFamilyScreen, AdminFamilyAdminPinScreen } from '../../features/admin/screens/AdminFamilyScreens';
import AdminFamilyDetailScreen from '../../features/admin/screens/AdminFamilyDetailScreen';
import TaskTemplatesScreen, { TaskTemplateAddScreen, TaskTemplateDetailScreen } from '../../features/admin/screens/TaskTemplatesScreen';
import { RewardCatalogAddScreen, RewardCatalogDetailScreen, RewardCatalogEditScreen } from '../../features/admin/screens/RewardCatalogScreens';
import RewardCatalogScreen from '../../features/admin/screens/RewardCatalogScreen';
import NotificationCampaignScreen from '../../features/admin/screens/NotificationCampaignScreen';
import AppConfigScreen from '../../features/admin/screens/AppConfigScreen';
import FamilyAdminPanelScreen from '../../features/family_admin/screens/FamilyAdminPanelScreen';
import NotificationHistoryScreen from '../../features/notifications/screens/NotificationHistoryScreen';
import NotificationPreferencesScreen from '../../features/notifications/screens/NotificationPreferencesScreen';
import ProfileScreen from '../../features/profile/screens/ProfileScreen';
import ChangePinScreen from '../../features/profile/screens/ChangePinScreen';
import CallBackScreen from '../../features/calls/CallBackScreen';
import ScoresReportsScreen from '../../features/reports/screens/ScoresReportsScreen';
import WeeklyDigestScreen from '../../features/reports/screens/WeeklyDigestScreen';
import AttendanceSummaryScreen from '../../features/reports/screens/AttendanceSummaryScreen';
import MonthlyReportScreen from '../../features/reports/screens/MonthlyReportScreen';
import ReportArchiveScreen from '../../features/reports/screens/ReportArchiveScreen';
import ChildSettingsScreen from '../../features/child/screens/ChildSettingsScreen';
import ParentSettingsScreen from '../../features/parent/screens/ParentSettingsScreen';
import TeacherSettingsScreen from '../../features/teacher/screens/TeacherSettingsScreen';
import AnalyticsScreen from '../../features/admin/screens/AnalyticsScreen';
import SupportTicketsScreen from '../../features/admin/screens/SupportTicketsScreen';
import ContentManagerScreen from '../../features/admin/screens/ContentManagerScreen';
import ModuleVisibilityScreen from '../../features/family_admin/screens/ModuleVisibilityScreen';
import NotificationRulesScreen from '../../features/family_admin/screens/NotificationRulesScreen';
import StorageConfigScreen from '../../features/family_admin/screens/StorageConfigScreen';
import SafetyAlertThresholdsScreen from '../../features/family_admin/screens/SafetyAlertThresholdsScreen';
import { EscalationSettingsScreen, ReportAutomationScreen, SafeZoneRulesScreen } from '../../features/family_admin/screens/AdvancedConfigScreens';
import { DocumentCategoryConfigScreen, DocumentCategoryEditScreen } from '../../features/family_admin/screens/DocumentCategoryScreens';
import { EmergencyContactAddScreen, EmergencyContactDetailScreen, EmergencyContactEditScreen, EmergencyContactsScreen } from '../../features/family_admin/screens/EmergencyContactScreens';
import EmergencyAccessRulesScreen from '../../features/family_admin/screens/EmergencyAccessRulesScreen';
import FinancePrivacyScreen from '../../features/family_admin/screens/FinancePrivacyScreen';
import VaultHomeScreen from '../../features/vault/screens/VaultHomeScreen';
import CategoryViewScreen from '../../features/vault/screens/CategoryViewScreen';
import DocumentUploadScreen from '../../features/vault/screens/DocumentUploadScreen';
import DocumentDetailScreen from '../../features/vault/screens/DocumentDetailScreen';
import DocumentSearchScreen from '../../features/vault/screens/DocumentSearchScreen';
import ExpiryDashboardScreen from '../../features/vault/screens/ExpiryDashboardScreen';
import EmergencyFolderScreen from '../../features/vault/screens/EmergencyFolderScreen';
import ShareDocumentViewScreen from '../../features/vault/screens/ShareDocumentViewScreen';
import HealthHomeScreen from '../../features/medical/screens/HealthHomeScreen';
import MemberHealthProfileScreen from '../../features/medical/screens/MemberHealthProfileScreen';
import EditHealthProfileScreen from '../../features/medical/screens/EditHealthProfileScreen';
import EmergencyCardScreen from '../../features/medical/screens/EmergencyCardScreen';
import VaccinationTrackerScreen from '../../features/medical/screens/VaccinationTrackerScreen';
import SafetyHomeScreen from '../../features/safety/screens/SafetyHomeScreen';
import FamilyMapScreen from '../../features/safety/screens/FamilyMapScreen';
import SafeZoneManagerScreen from '../../features/safety/screens/SafeZoneManagerScreen';
import AddEditSafeZoneScreen from '../../features/safety/screens/AddEditSafeZoneScreen';
import LocationAlertHistoryScreen from '../../features/safety/screens/LocationAlertHistoryScreen';
import SosAlertScreen from '../../features/safety/screens/SosAlertScreen';
import EmergencyButtonScreen from '../../features/safety/screens/EmergencyButtonScreen';
import LocationSettingsScreen from '../../features/safety/screens/LocationSettingsScreen';
import FinanceDashboardScreen from '../../features/finance/screens/FinanceDashboardScreen';
import BudgetManagerScreen from '../../features/finance/screens/BudgetManagerScreen';
import BudgetEditScreen from '../../features/finance/screens/BudgetEditScreen';
import FinanceSettingsScreen from '../../features/finance/screens/FinanceSettingsScreen';

const EmergencyCardPublicRoute: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  return <EmergencyCardScreen shareToken={token} />;
};

const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: readonly UserRole[] }> = ({
  children,
  allowedRoles
}) => {
  const { isAuthenticated, isAuthReady, user } = useAuth();

  if (!isAuthReady) return <SplashScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && (!user || !allowedRoles.includes(user.role))) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};


// Reads auth context directly so it always has the live user value,
// regardless of when the parent AppRouter last rendered.
const RoleRedirect: React.FC = () => {
  const { user, isAuthReady } = useAuth();

  if (!isAuthReady) return <SplashScreen />;

  switch (user?.role) {
    case UserRole.SUPER_ADMIN:   return <Navigate to="/admin" replace />;
    case UserRole.FAMILY_ADMIN:  return <Navigate to="/parent/admin" replace />;
    case UserRole.PARENT:        return <Navigate to="/parent" replace />;
    case UserRole.CHILD:         return <Navigate to="/child" replace />;
    case UserRole.TEACHER:       return <Navigate to="/teacher" replace />;
    case UserRole.ELDER:         return <Navigate to="/elder" replace />;
    default:                     return <Navigate to="/login" replace />;
  }
};

const familyModuleRoles = RouteRoles.familyMember;
const guardianRoles = RouteRoles.guardian;

const AppRouter: React.FC = () => {
  const { isAuthReady } = useAuth();

  if (!isAuthReady) return <SplashScreen />;

  return (
    <Routes>
      <Route path="/splash" element={<SplashScreen />} />
      <Route path="/login" element={<PhoneLoginScreen />} />
      {/* FF-174: one sign-in (mobile + PIN). No OTP, no self sign-up: the SuperAdmin adds a family, the FamilyAdmin adds members. */}
      <Route path="/otp-verify" element={<Navigate to="/login" replace />} />
      <Route path="/child-login" element={<Navigate to="/login" replace />} />
      <Route path="/family-setup" element={<Navigate to="/login" replace />} />

      <Route path="vault/share/:token" element={<ShareDocumentViewScreen />} />
      <Route path="medical/emergency-card/:token" element={<EmergencyCardPublicRoute />} />

      {/* Main App Shell */}
      <Route path="/" element={
        <ProtectedRoute>
          <AppNavShell />
        </ProtectedRoute>
      }>
        <Route index element={<RoleRedirect />} />
        
        <Route element={<ProtectedRoute allowedRoles={[UserRole.PARENT, UserRole.FAMILY_ADMIN]}><Outlet /></ProtectedRoute>}>
          <Route path="parent" element={<ParentHomeScreen />} />
          <Route path="parent/members" element={<FamilyMembersScreen />} />
          <Route path="parent/members/:memberId" element={<MemberDetailScreen />} />
          <Route path="parent/members/:memberId/edit" element={<MemberEditScreen />} />
          <Route path="parent/members/:memberId/pin" element={<MemberPinScreen />} />
          <Route path="parent/children/:childId" element={<ChildDetailScreen />} />
          <Route path="parent/feedback" element={<FeedbackInboxScreen />} />
          <Route path="parent/feedback/:feedbackId" element={<FeedbackDetailScreen />} />
          <Route path="parent/routine/:childId" element={<RoutineBuilderScreen />} />
          <Route path="parent/routine/:childId/add" element={<AddTaskScreen />} />
          <Route path="parent/routine/:childId/task/:taskId" element={<RoutineTaskDetailScreen />} />
          <Route path="parent/routine/:childId/edit/:taskId" element={<AddTaskScreen />} />
          <Route path="parent/verification" element={
            <ProtectedRoute allowedRoles={[UserRole.PARENT, UserRole.FAMILY_ADMIN]}><VerificationQueueScreen /></ProtectedRoute>
          } />
          <Route path="parent/rewards" element={<RewardShopScreen />} />
          <Route path="parent/rewards/new" element={<RewardAddScreen />} />
          <Route path="parent/rewards/:rewardId" element={<RewardDetailScreen />} />
          <Route path="parent/rewards/:rewardId/edit" element={<RewardEditScreen />} />
          <Route path="parent/goals" element={<FamilyGoalsScreen />} />
          <Route path="parent/goals/new" element={<GoalAddScreen />} />
          <Route path="parent/goals/:goalId" element={<GoalDetailScreen />} />
          <Route path="parent/goals/:goalId/edit" element={<GoalEditScreen />} />
          <Route path="parent/ledger" element={<FamilyLedgerScreen />} />
          <Route path="parent/settings" element={<ParentSettingsScreen />} />
          <Route path="parent/profile" element={<Navigate to="/profile" replace />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={[UserRole.FAMILY_ADMIN]}><Outlet /></ProtectedRoute>}>
          <Route path="parent/admin" element={<FamilyAdminPanelScreen />} />
          <Route path="parent/add-member" element={<AddMemberScreen />} />
          <Route path="family-admin/modules" element={<ModuleVisibilityScreen />} />
          <Route path="family-admin/notifications" element={<NotificationRulesScreen />} />
          <Route path="family-admin/storage" element={<StorageConfigScreen />} />
          <Route path="family-admin/alert-thresholds" element={<SafetyAlertThresholdsScreen />} />
          <Route path="family-admin/emergency-access" element={<EmergencyAccessRulesScreen />} />
          <Route path="family-admin/finance-privacy" element={<FinancePrivacyScreen />} />
          <Route path="family-admin/safe-zone-rules" element={<SafeZoneRulesScreen />} />
          <Route path="family-admin/report-automation" element={<ReportAutomationScreen />} />
          <Route path="family-admin/escalation" element={<EscalationSettingsScreen />} />
          <Route path="family-admin/document-categories" element={<DocumentCategoryConfigScreen />} />
          <Route path="family-admin/document-categories/:code" element={<DocumentCategoryEditScreen />} />
          <Route path="family-admin/emergency-contacts" element={<EmergencyContactsScreen />} />
          <Route path="family-admin/emergency-contacts/new" element={<EmergencyContactAddScreen />} />
          <Route path="family-admin/emergency-contacts/:index" element={<EmergencyContactDetailScreen />} />
          <Route path="family-admin/emergency-contacts/:index/edit" element={<EmergencyContactEditScreen />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={[UserRole.TEACHER]}><Outlet /></ProtectedRoute>}>
          <Route path="teacher" element={<TeacherHomeScreen />} />
          <Route path="teacher/attendance/:sessionId" element={<AttendanceMarkingScreen />} />
          <Route path="teacher/create-session" element={<CreateSessionScreen />} />
          <Route path="teacher/feedback/new" element={<FeedbackSubmissionScreen />} />
          <Route path="teacher/feedback/history" element={<FeedbackHistoryScreen />} />
          <Route path="teacher/feedback/:feedbackId" element={<TeacherFeedbackDetailScreen />} />
          <Route path="teacher/feedback/:feedbackId/edit" element={<FeedbackEditScreen />} />
          <Route path="teacher/settings" element={<TeacherSettingsScreen />} />
          <Route path="teacher/profile" element={<Navigate to="/profile" replace />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={[UserRole.CHILD]}><Outlet /></ProtectedRoute>}>
          <Route path="child" element={<ChildHomeScreen />} />
          <Route path="child/tasks/:completionId" element={<TaskDetailScreen />} />
          <Route path="child/coins" element={<CoinsRewardsScreen />} />
          <Route path="child/scores" element={<MyScoresScreen />} />
          <Route path="child/family" element={<ChildFamilyScreen />} />
          <Route path="child/settings" element={<ChildSettingsScreen />} />
          <Route path="child/settings/pin" element={<Navigate to="/profile/pin" replace />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={[UserRole.ELDER]}><Outlet /></ProtectedRoute>}>
          <Route path="elder" element={<ElderHomeScreen />} />
          <Route path="elder/appreciate/:childId" element={<ElderSendAppreciationScreen />} />
          <Route path="elder/settings" element={<ElderSettingsScreen />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}><Outlet /></ProtectedRoute>}>
          <Route path="admin" element={<AdminDashboardScreen />} />
          <Route path="admin/families" element={<FamilyManagementScreen />} />
          <Route path="admin/families/new" element={<AdminAddFamilyScreen />} />
          <Route path="admin/families/:familyId" element={<AdminFamilyDetailScreen />} />
          <Route path="admin/families/:familyId/admin-pin" element={<AdminFamilyAdminPinScreen />} />
          <Route path="admin/task-templates" element={<TaskTemplatesScreen />} />
          <Route path="admin/task-templates/new" element={<TaskTemplateAddScreen />} />
          <Route path="admin/task-templates/:templateId" element={<TaskTemplateDetailScreen />} />
          <Route path="admin/reward-catalog" element={<RewardCatalogScreen />} />
          <Route path="admin/reward-catalog/new" element={<RewardCatalogAddScreen />} />
          <Route path="admin/reward-catalog/:rewardId" element={<RewardCatalogDetailScreen />} />
          <Route path="admin/reward-catalog/:rewardId/edit" element={<RewardCatalogEditScreen />} />
          <Route path="admin/campaigns" element={<NotificationCampaignScreen />} />
          <Route path="admin/config" element={<AppConfigScreen />} />
          <Route path="admin/analytics" element={<AnalyticsScreen />} />
          <Route path="admin/support" element={<SupportTicketsScreen />} />
          <Route path="admin/content" element={<ContentManagerScreen />} />
        </Route>

        {/* Vault: Parent/FamilyAdmin only, mirroring DocumentVaultService (MOB-009). */}
        {AppConfig.features.documentVault && (
          <Route element={<ProtectedRoute allowedRoles={RouteRoles.vault}><Outlet /></ProtectedRoute>}>
            <Route path="vault" element={<VaultHomeScreen />} />
            <Route path="vault/search" element={<DocumentSearchScreen />} />
            <Route path="vault/upload" element={<DocumentUploadScreen />} />
            <Route path="vault/expiry" element={<ExpiryDashboardScreen />} />
            <Route path="vault/emergency" element={<EmergencyFolderScreen />} />
            <Route path="vault/category/:categoryId" element={<CategoryViewScreen />} />
            <Route path="vault/:documentId" element={<DocumentDetailScreen />} />
          </Route>
        )}

        {/* Medical: lists and edits for Parent/FamilyAdmin; one profile also for Child (own) and Elder (summary). */}
        {AppConfig.features.medicalRecords && (
          <>
            <Route element={<ProtectedRoute allowedRoles={RouteRoles.medicalManage}><Outlet /></ProtectedRoute>}>
              <Route path="medical" element={<HealthHomeScreen />} />
              <Route path="medical/new" element={<EditHealthProfileScreen createMode />} />
              <Route path="medical/:memberId/edit" element={<EditHealthProfileScreen />} />
              <Route path="medical/:memberId/emergency-card" element={<EmergencyCardScreen />} />
              <Route path="medical/:memberId/vaccinations" element={<VaccinationTrackerScreen />} />
              <Route path="medical/:memberId/vaccinations/new" element={<VaccinationAddScreen />} />
              <Route path="medical/:memberId/vaccinations/:vaccinationId" element={<VaccinationDetailScreen />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={RouteRoles.medicalProfileRead}><Outlet /></ProtectedRoute>}>
              <Route path="medical/:memberId" element={<MemberHealthProfileScreen />} />
            </Route>
          </>
        )}

        {/* Profile + notifications are per-user data: any signed-in role. */}
        <Route path="profile" element={<ProfileScreen />} />
        <Route path="profile/pin" element={<ChangePinScreen />} />
        <Route path="call/:userId" element={<CallBackScreen />} />
        <Route path="notifications" element={<NotificationHistoryScreen />} />
        <Route path="notifications/preferences" element={<NotificationPreferencesScreen />} />

        {/* Calendar: every family role (no family scope for SuperAdmin). */}
        <Route element={<ProtectedRoute allowedRoles={familyModuleRoles}><Outlet /></ProtectedRoute>}>
          <Route path="calendar" element={<FamilyCalendarScreen />} />
          <Route path="calendar/event/:eventId" element={<EventDetailScreen />} />
        </Route>
        {/* Calendar writes: Parent, FamilyAdmin and Teacher only, mirroring CalendarService (MOB-010). */}
        <Route element={<ProtectedRoute allowedRoles={RouteRoles.calendarWrite}><Outlet /></ProtectedRoute>}>
          <Route path="calendar/create" element={<CreateEventScreen />} />
          <Route path="calendar/edit/:eventId" element={<CreateEventScreen />} />
        </Route>

        {/* Safety, Reports, Finance: Parent/FamilyAdmin only — mirrors the backend gates (ProjectOverview §14.4, §16.4, §15). */}
        <Route element={<ProtectedRoute allowedRoles={guardianRoles}><Outlet /></ProtectedRoute>}>
          {AppConfig.features.safetyLocation && (
            <>
              <Route path="safety" element={<SafetyHomeScreen />} />
              <Route path="safety/map" element={<FamilyMapScreen />} />
              <Route path="safety/zones" element={<SafeZoneManagerScreen />} />
              <Route path="safety/zones/add" element={<AddEditSafeZoneScreen />} />
              <Route path="safety/zones/:zoneId" element={<SafeZoneDetailScreen />} />
              <Route path="safety/zones/edit/:zoneId" element={<AddEditSafeZoneScreen />} />
              <Route path="safety/alerts" element={<LocationAlertHistoryScreen />} />
              <Route path="safety/sos-alert" element={<SosAlertScreen />} />
              <Route path="safety/settings" element={<LocationSettingsScreen />} />
            </>
          )}

          <Route path="reports" element={<ScoresReportsScreen />} />
          <Route path="reports/weekly" element={<WeeklyDigestScreen />} />
          <Route path="reports/attendance" element={<AttendanceSummaryScreen />} />
          <Route path="reports/monthly" element={<MonthlyReportScreen />} />
          <Route path="reports/archive" element={<ReportArchiveScreen />} />

          {AppConfig.features.financeTracker && (
            <>
              <Route path="finance" element={<FinanceDashboardScreen />} />
              <Route path="finance/transactions" element={<FinanceDashboardScreen />} />
              <Route path="finance/categories" element={<FinanceDashboardScreen />} />
              <Route path="finance/budget" element={<BudgetManagerScreen />} />
              <Route path="finance/budget/:category" element={<BudgetEditScreen />} />
              <Route path="finance/commitments" element={<FinanceDashboardScreen />} />
              <Route path="finance/settings" element={<FinanceSettingsScreen />} />
            </>
          )}
        </Route>

        {/* SOS button: Child only (the backend accepts SOS from a Child JWT only). */}
        {AppConfig.features.safetyLocation && (
          <Route element={<ProtectedRoute allowedRoles={[UserRole.CHILD]}><Outlet /></ProtectedRoute>}>
            <Route path="safety/emergency" element={<EmergencyButtonScreen />} />
          </Route>
        )}
        
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRouter;
