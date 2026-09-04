import { View, Text, StyleSheet } from 'react-native';

export default function PostDetailScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Post Detail / Comments</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '600' },
});
