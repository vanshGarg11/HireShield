import type { AuthMode, AuthStatus, SignupProfile, SignupStage } from '../types'
import { LoginPage } from './auth/LoginPage'
import { OtpPage } from './auth/OtpPage'
import { SignupPage } from './auth/SignupPage'

type AuthPageProps = {
  authMode: AuthMode
  email: string
  otp: string
  password: string
  profile: SignupProfile
  signupStage: SignupStage
  status: AuthStatus
  loading: boolean
  onBackToSignupDetails: () => void
  onModeChange: (mode: AuthMode) => void
  onEmailChange: (value: string) => void
  onOtpChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onProfileChange: React.Dispatch<React.SetStateAction<SignupProfile>>
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onBackToHome?: () => void
}

export const AuthPage = ({
  authMode,
  email,
  otp,
  password,
  profile,
  signupStage,
  status,
  loading,
  onBackToSignupDetails,
  onModeChange,
  onEmailChange,
  onOtpChange,
  onPasswordChange,
  onProfileChange,
  onSubmit,
  onBackToHome
}: AuthPageProps) => {
  if (authMode === 'signup' && signupStage === 'otp') {
    return (
      <OtpPage
        email={email}
        loading={loading}
        otp={otp}
        status={status}
        onBack={onBackToSignupDetails}
        onOtpChange={onOtpChange}
        onSubmit={onSubmit}
      />
    )
  }

  if (authMode === 'signup') {
    return (
      <SignupPage
        email={email}
        loading={loading}
        password={password}
        profile={profile}
        status={status}
        onEmailChange={onEmailChange}
        onLogin={() => onModeChange('login')}
        onPasswordChange={onPasswordChange}
        onProfileChange={onProfileChange}
        onSubmit={onSubmit}
        onBackToHome={onBackToHome}
      />
    )
  }

  return (
    <LoginPage
      email={email}
      loading={loading}
      password={password}
      status={status}
      onEmailChange={onEmailChange}
      onPasswordChange={onPasswordChange}
      onSignup={() => onModeChange('signup')}
      onSubmit={onSubmit}
      onBackToHome={onBackToHome}
    />
  )
}
