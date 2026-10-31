import { View, StyleSheet } from 'react-native';
import AccountActions from '../components/AccountActions';
import ShopLinks from '../components/ShopLinks';
import ProfileScreen from './ProfileScreen';
import { colors } from '../theme';

export default function ProfileTabScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.rest}>
        <ProfileScreen />
      </View>
      <ShopLinks />
      <AccountActions />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  rest: { flexGrow: 0, flexShrink: 1, paddingBottom: 16 },
});
