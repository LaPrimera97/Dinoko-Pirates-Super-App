import { useCallback, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import BrandHeader from '../components/BrandHeader';
import AccountActions from '../components/AccountActions';
import StatusViewer from '../components/StatusViewer';
import ProfileScreen from './ProfileScreen';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import { getStatuses, Status } from '../api/statuses';
import { colors } from '../theme';

export default function ProfileTabScreen() {
  const { brand, refreshBrand } = useBrand();
  const { token, role } = useAuth();
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [viewerVisible, setViewerVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshBrand();
      (async () => {
        try {
          setStatuses(await getStatuses(token));
        } catch {
          return;
        }
      })();
    }, [token, refreshBrand])
  );

  return (
    <View style={styles.container}>
      <BrandHeader
        brand={brand}
        hasStatus={statuses.length > 0}
        onPhotoPress={() => setViewerVisible(true)}
      />
      <View style={styles.rest}>
        <ProfileScreen />
      </View>
      <AccountActions />
      <StatusViewer
        statuses={statuses}
        visible={viewerVisible}
        onClose={() => setViewerVisible(false)}
        token={token}
        canReact={role !== 'admin'}
        showCounts={role === 'admin'}
        onStatusDeleted={(statusId) => setStatuses((prev) => prev.filter((s) => s.id !== statusId))}
        onStatusChange={(statusId, reactions, myReaction) =>
          setStatuses((prev) =>
            prev.map((s) => (s.id === statusId ? { ...s, reactions, my_reaction: myReaction } : s))
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  rest: { flex: 1 },
});
