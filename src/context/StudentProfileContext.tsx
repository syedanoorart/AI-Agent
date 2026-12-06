import React, { createContext, useContext, useMemo } from 'react';
import { StudentProfile } from '../types';
import {
  resolveAcademicIdentity,
  ResolvedAcademicIdentity,
} from '../utils/academicProfileResolver';
import type { ActiveSupabaseUser } from '../services/supabaseClient';

export interface StudentProfileContextValue {
  profile: StudentProfile;
  identity: ResolvedAcademicIdentity;
  profileVersion: number;
  authUser: ActiveSupabaseUser | null;
  activeStudentId: string;
  isDemoMode: boolean;
  updateProfile: (
    nextProfile: StudentProfile,
    options?: { syncRemote?: boolean; notify?: boolean; toastMessage?: string }
  ) => Promise<void>;
  updateTargetCareerRole: (nextRole: string) => Promise<void>;
  updateMissingProfileFields: (patch: Partial<StudentProfile>) => Promise<void>;
}

const StudentProfileContext = createContext<StudentProfileContextValue | null>(null);

interface StudentProfileProviderProps {
  profile: StudentProfile;
  profileVersion: number;
  authUser: ActiveSupabaseUser | null;
  activeStudentId: string;
  isDemoMode: boolean;
  onUpdateProfile: StudentProfileContextValue['updateProfile'];
  onUpdateTargetCareerRole: StudentProfileContextValue['updateTargetCareerRole'];
  onUpdateMissingProfileFields: StudentProfileContextValue['updateMissingProfileFields'];
  children: React.ReactNode;
}

export function StudentProfileProvider({
  profile,
  profileVersion,
  authUser,
  activeStudentId,
  isDemoMode,
  onUpdateProfile,
  onUpdateTargetCareerRole,
  onUpdateMissingProfileFields,
  children,
}: StudentProfileProviderProps) {
  const identity = useMemo(() => resolveAcademicIdentity(profile), [profile]);

  const value = useMemo<StudentProfileContextValue>(
    () => ({
      profile,
      identity,
      profileVersion,
      authUser,
      activeStudentId,
      isDemoMode,
      updateProfile: onUpdateProfile,
      updateTargetCareerRole: onUpdateTargetCareerRole,
      updateMissingProfileFields: onUpdateMissingProfileFields,
    }),
    [
      profile,
      identity,
      profileVersion,
      authUser,
      activeStudentId,
      isDemoMode,
      onUpdateProfile,
      onUpdateTargetCareerRole,
      onUpdateMissingProfileFields,
    ]
  );

  return (
    <StudentProfileContext.Provider value={value}>
      {children}
    </StudentProfileContext.Provider>
  );
}

export function useStudentProfile(): StudentProfileContextValue {
  const ctx = useContext(StudentProfileContext);
  if (!ctx) {
    throw new Error('useStudentProfile must be used within a StudentProfileProvider');
  }
  return ctx;
}
