import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { useAppTheme } from '../../theme/appTheme';
import { useHisabAction, useHisabSelector } from '../../navigation/HisabAppContext';
import { BackupStatus, backUpToFolder, chooseBackupFolder, folderLabel, getBackupStatus, turnOffAutoBackup } from '../../services/autoBackup';
import { styles } from '../BudgetsScreen.styles';
import { BackupFileRows } from './BackupFileRows';

const when = (at: number | null) => {
  if (!at) return 'never';
  const days = Math.floor((Date.now() - at) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
};

/**
 * Settings rows for keeping records safe: the cloud backup's state (with "back up now") and the
 * weekly backup file in a folder of the person's choice.
 */
export function BackupRows() {
  const theme = useAppTheme();
  const pending = useHisabSelector(a => a.pendingBackupCount);
  const localOnly = useHisabSelector(a => a.localOnly);
  const backUpNow = useHisabAction('backUpNow');
  const [status, setStatus] = useState<BackupStatus>({ folder: null, lastAt: null });
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    getBackupStatus().then(setStatus);
  }, []);
  useEffect(refresh, [refresh]);

  // Read when needed, so the latest records are written.
  const latestState = useHisabSelector(a => a.state);

  const choose = async () => {
    setBusy(true);
    try {
      const next = await chooseBackupFolder(latestState);
      if (next) {
        setStatus(next);
        Alert.alert('Weekly backup on', `A backup file was saved in "${folderLabel(next.folder)}". A new one is saved there every week, and the last 5 are kept.`);
      }
    } catch {
      Alert.alert('Could not save there', 'Choose another folder, for example Download or Documents.');
    } finally {
      setBusy(false);
    }
  };

  const options = () => {
    Alert.alert('Weekly backup file', `Saved in "${folderLabel(status.folder)}", last ${when(status.lastAt)}.`, [
      { text: 'Turn off', style: 'destructive', onPress: () => turnOffAutoBackup().then(refresh) },
      { text: 'Change folder', onPress: choose },
      {
        text: 'Back up now',
        onPress: async () => {
          const result = await backUpToFolder(latestState, true);
          if (result instanceof Error) Alert.alert('Backup failed', 'The folder could not be written. Choose it again.');
          refresh();
        },
      },
    ]);
  };

  const cloudSub = localOnly
    ? 'Offline mode: sign in to back up to the cloud'
    : pending > 0
      ? `${pending} ${pending === 1 ? 'record is' : 'records are'} waiting to upload · tap to back up now`
      : 'All records are backed up ✓';

  return (
    <>
      <TouchableOpacity style={styles.menuRow} onPress={() => (localOnly ? undefined : backUpNow())} activeOpacity={0.7}>
        <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
          <AppIcon name="cloud" size={17} color={pending > 0 ? theme.warning : theme.primary} />
        </View>
        <View style={styles.menuTextCol}>
          <Text style={[styles.menuRowTitle, { color: theme.text }]}>Cloud backup</Text>
          <Text style={[styles.menuRowSub, { color: pending > 0 ? theme.warning : theme.muted }]}>{cloudSub}</Text>
        </View>
      </TouchableOpacity>

      {Platform.OS === 'android' ? (
        <>
          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />
          <TouchableOpacity style={styles.menuRow} onPress={status.folder ? options : choose} disabled={busy} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="download" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Automatic backup file</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>
                {status.folder
                  ? `Weekly to "${folderLabel(status.folder)}" · last ${when(status.lastAt)}`
                  : 'Off · choose a folder (it stays even if the app is removed)'}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>
          <BackupFileRows locked={!!status.locked} onChanged={refresh} />
        </>
      ) : null}
    </>
  );
}
