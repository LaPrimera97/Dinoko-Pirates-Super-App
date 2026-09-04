import AuthStack from './AuthStack';
import MainDrawer from './MainDrawer';

// TEMPORARY: hardcoded until real auth state is wired up in the next phase.
const IS_LOGGED_IN = false;

export default function RootNavigator() {
  return IS_LOGGED_IN ? <MainDrawer /> : <AuthStack />;
}
