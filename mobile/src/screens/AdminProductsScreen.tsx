import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import InlineError from '../components/InlineError';
import LoadingView from '../components/LoadingView';
import { showToast } from '../ui/FeedbackProvider';
import { friendlyError } from '../utils/friendlyError';
import { formatRand } from '../utils/money';
import { useAuth } from '../context/AuthContext';
import {
  addVariant,
  AdminProduct,
  createProduct,
  getAdminProducts,
  ProductImageFile,
  removeProductImage,
  updateProduct,
  updateVariant,
  uploadProductImage,
} from '../api/adminMerch';
import { colors } from '../theme';

type Row = { key: string; id?: string; label: string; stock: string; origLabel?: string; origStock?: string };

let rowCounter = 0;
const newKey = () => `row-${++rowCounter}`;

function randToCents(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  return cents <= 10000000 ? cents : null;
}

export default function AdminProductsScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceText, setPriceText] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<ProductImageFile | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setProducts(await getAdminProducts(token));
      setError(null);
    } catch (e) {
      setError(friendlyError(e, 'Could not load products.'));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openForm = (target: AdminProduct | 'new') => {
    setError(null);
    setPendingImage(null);
    setRemoveImage(false);
    if (target === 'new') {
      setName('');
      setDescription('');
      setPriceText('');
      setIsActive(true);
      setCurrentImageUrl(null);
      setRows([{ key: newKey(), label: '', stock: '0' }]);
    } else {
      setName(target.name);
      setDescription(target.description ?? '');
      setPriceText((target.price_cents / 100).toFixed(2));
      setIsActive(target.is_active);
      setCurrentImageUrl(target.image_url);
      setRows(
        target.variants.map((v) => ({
          key: newKey(),
          id: v.id,
          label: v.label,
          stock: String(v.stock),
          origLabel: v.label,
          origStock: String(v.stock),
        }))
      );
    }
    setEditing(target);
  };

  const updateRow = (key: string, patch: Partial<Row>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const pickPhoto = async () => {
    if (isSaving) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showToast('error', 'Photo library access is needed to choose a product photo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      setPendingImage({
        uri: asset.uri,
        name: asset.fileName || `product-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
      setRemoveImage(false);
    } catch (e: any) {
      console.log('pickPhoto failed', e);
      showToast('error', 'Could not open the photo picker: ' + (e?.message ?? 'unknown error'));
    }
  };

  const removePhoto = () => {
    if (pendingImage) {
      setPendingImage(null);
    } else if (currentImageUrl) {
      setRemoveImage(true);
    }
  };

  const previewUri = pendingImage ? pendingImage.uri : removeImage ? null : currentImageUrl;

  const validate = (): string | null => {
    if (!name.trim()) return 'Please enter a product name.';
    if (randToCents(priceText) === null) return 'Enter the price in rand, for example 150 or 149.90.';
    if (rows.length === 0) return 'Add at least one size or option.';
    const seen = new Set<string>();
    for (const row of rows) {
      const label = row.label.trim();
      if (!label) return 'Every size needs a name.';
      if (seen.has(label.toLowerCase())) return 'Size names must all be different.';
      seen.add(label.toLowerCase());
      if (!/^\d+$/.test(row.stock.trim()) || parseInt(row.stock, 10) > 100000) {
        return 'Stock must be a whole number, 0 or more.';
      }
    }
    return null;
  };

  const handleSave = async () => {
    if (!token || !editing || isSaving) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    const cents = randToCents(priceText) as number;
    setIsSaving(true);
    setError(null);
    let photoProblem: string | null = null;
    try {
      let productId: string;
      if (editing === 'new') {
        const created = await createProduct(token, {
          name: name.trim(),
          description: description.trim() || null,
          price_cents: cents,
          image_url: null,
          variants: rows.map((r) => ({ label: r.label.trim(), stock: parseInt(r.stock, 10) })),
        });
        productId = created.id;
      } else {
        productId = editing.id;
        await updateProduct(token, productId, {
          name: name.trim(),
          description: description.trim() || null,
          price_cents: cents,
          is_active: isActive,
        });
        for (const row of rows) {
          const label = row.label.trim();
          const stock = parseInt(row.stock, 10);
          if (row.id) {
            const patch: { label?: string; stock?: number } = {};
            if (label !== row.origLabel) patch.label = label;
            if (row.stock.trim() !== row.origStock) patch.stock = stock;
            if (Object.keys(patch).length > 0) await updateVariant(token, row.id, patch);
          } else {
            await addVariant(token, productId, { label, stock });
          }
        }
      }
      try {
        if (pendingImage) {
          await uploadProductImage(token, productId, pendingImage);
        } else if (removeImage && currentImageUrl) {
          await removeProductImage(token, productId);
        }
      } catch (e) {
        photoProblem = friendlyError(e, 'The photo could not be saved.');
      }
      setEditing(null);
      await load();
      if (photoProblem) {
        showToast('error', 'Product saved, but the photo failed: ' + photoProblem + ' Open the product to try again.');
      } else {
        showToast('success', 'Product saved.');
      }
    } catch (e) {
      setError(friendlyError(e, 'Could not save the product.'));
      await load();
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <LoadingView />;

  if (editing) {
    return (
      <KeyboardAvoidingView style={styles.container} behavior="padding">
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.heading}>{editing === 'new' ? 'New product' : 'Edit product'}</Text>

          <Text style={styles.label}>Photo</Text>
          <TouchableOpacity
            style={styles.photoBox}
            onPress={pickPhoto}
            disabled={isSaving}
            activeOpacity={0.8}
            accessibilityLabel="Choose product photo"
          >
            {previewUri ? (
              <Image source={{ uri: previewUri }} style={styles.photo} resizeMode="cover" />
            ) : (
              <View style={[styles.photo, styles.photoEmpty]}>
                <Ionicons name="image-outline" size={40} color={colors.placeholder} />
              </View>
            )}
          </TouchableOpacity>
          <View style={styles.photoActions}>
            <TouchableOpacity
              style={styles.photoActionButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={pickPhoto}
              disabled={isSaving}
              accessibilityLabel="Choose product photo button"
            >
              <Text style={styles.photoActionText}>{previewUri ? 'Change photo' : 'Choose photo'}</Text>
            </TouchableOpacity>
            {previewUri ? (
              <TouchableOpacity
                style={styles.photoActionButton}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={removePhoto}
                disabled={isSaving}
                accessibilityLabel="Remove product photo"
              >
                <Text style={styles.photoRemoveText}>Remove photo</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Dinoko Pirates jersey"
            placeholderTextColor={colors.placeholder}
            maxLength={120}
            accessibilityLabel="Product name"
          />

          <Text style={styles.label}>Price (rand)</Text>
          <TextInput
            style={styles.input}
            value={priceText}
            onChangeText={setPriceText}
            placeholder="150.00"
            placeholderTextColor={colors.placeholder}
            keyboardType="decimal-pad"
            maxLength={10}
            accessibilityLabel="Product price in rand"
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={description}
            onChangeText={setDescription}
            placeholder="What fans should know"
            placeholderTextColor={colors.placeholder}
            maxLength={1000}
            multiline
            accessibilityLabel="Product description"
          />

          <Text style={styles.label}>Sizes and stock</Text>
          {rows.map((row) => (
            <View key={row.key} style={styles.variantRow}>
              <TextInput
                style={[styles.input, styles.variantLabel]}
                value={row.label}
                onChangeText={(t) => updateRow(row.key, { label: t })}
                placeholder="Size"
                placeholderTextColor={colors.placeholder}
                maxLength={40}
                accessibilityLabel="Size name"
              />
              <TextInput
                style={[styles.input, styles.variantStock]}
                value={row.stock}
                onChangeText={(t) => updateRow(row.key, { stock: t.replace(/\D/g, '') })}
                placeholder="Stock"
                placeholderTextColor={colors.placeholder}
                keyboardType="number-pad"
                maxLength={6}
                accessibilityLabel="Stock for this size"
              />
              {!row.id ? (
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                  accessibilityLabel="Remove this size"
                >
                  <Text style={styles.removeText}>X</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.removeButton} />
              )}
            </View>
          ))}
          <TouchableOpacity
            style={styles.addRow}
            onPress={() => setRows((prev) => [...prev, { key: newKey(), label: '', stock: '0' }])}
            accessibilityLabel="Add a size"
          >
            <Text style={styles.addRowText}>Add a size</Text>
          </TouchableOpacity>
          {editing !== 'new' ? (
            <Text style={styles.hint}>Sizes cannot be deleted. Set the stock to 0 to mark a size sold out.</Text>
          ) : null}

          {editing !== 'new' ? (
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Shown in the shop</Text>
              <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: colors.accent }} />
            </View>
          ) : null}

          {error ? <InlineError message={error} /> : null}

          <TouchableOpacity
            style={[styles.primaryButton, isSaving && styles.disabled]}
            onPress={handleSave}
            disabled={isSaving}
            accessibilityLabel="Save product"
          >
            {isSaving ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Save</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setEditing(null)} disabled={isSaving}>
            <Text style={styles.secondaryText}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: 48 + insets.bottom }]}
    >
      <TouchableOpacity style={styles.primaryButton} onPress={() => openForm('new')} accessibilityLabel="Add product">
        <Text style={styles.primaryText}>Add product</Text>
      </TouchableOpacity>

      {error ? <InlineError message={error} /> : null}

      {products.length === 0 ? (
        <Text style={styles.empty}>No products yet.</Text>
      ) : (
        products.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={[styles.card, !p.is_active && styles.cardDimmed]}
            onPress={() => openForm(p)}
          >
            {p.image_url ? (
              <Image source={{ uri: p.image_url }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty]}>
                <Ionicons name="image-outline" size={22} color={colors.placeholder} />
              </View>
            )}
            <View style={styles.cardText}>
              <Text style={styles.cardTitle}>
                {p.name} - {formatRand(p.price_cents)}
              </Text>
              <Text style={styles.cardMeta}>{p.variants.map((v) => `${v.label}: ${v.stock}`).join('   ')}</Text>
              {!p.is_active ? <Text style={styles.cardMeta}>Hidden from the shop</Text> : null}
            </View>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20 },
  heading: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: 20 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  photoBox: { borderRadius: 8, overflow: 'hidden', marginBottom: 8 },
  photo: { width: '100%', height: 200 },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  photoActions: { flexDirection: 'row', gap: 24, marginBottom: 20 },
  photoActionButton: { paddingVertical: 10 },
  photoActionText: { color: colors.accent, fontWeight: '600', fontSize: 14 },
  photoRemoveText: { color: colors.danger, fontWeight: '600', fontSize: 14 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    color: colors.textPrimary,
    marginBottom: 16,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  variantRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  variantLabel: { flex: 2 },
  variantStock: { flex: 1 },
  removeButton: { width: 36, height: 46, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: colors.danger, fontWeight: '700', fontSize: 16 },
  addRow: { alignSelf: 'flex-start', paddingVertical: 8, marginBottom: 8 },
  addRowText: { color: colors.accent, fontWeight: '600', fontSize: 14 },
  hint: { color: colors.textSecondary, fontSize: 12, marginBottom: 16 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  switchLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  primaryButton: { backgroundColor: colors.accent, borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.6 },
  secondaryButton: { alignItems: 'center', paddingVertical: 14 },
  secondaryText: { color: colors.textSecondary, fontWeight: '600' },
  empty: { color: colors.textSecondary, marginTop: 20 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: 12,
    marginTop: 10,
  },
  cardDimmed: { opacity: 0.6 },
  thumb: { width: 56, height: 56, borderRadius: 6 },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.border },
  cardText: { flex: 1 },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  cardMeta: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
});
