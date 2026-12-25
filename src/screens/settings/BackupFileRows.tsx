import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '../../components/AppText';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { TextPromptModal } from '../../components/TextPromptModal';
import { useAppTheme } from '../../theme/appTheme';
import { useHisabAction } from '../../navigation/HisabAppContext';
import { describeBackup, pickBackupFile, setBackupPassword } from '../../services/autoBackup';
import { WrongPasswordError } from '../../services/backupCrypto';
import { styles } from '../BudgetsScreen.styles';
import { plural } from '../../utils/fastFormat';

type Prompt = { kind: 'set' } | { kind: 'open'; open: (password: string) => Promise<string> };

/** "Restore from a backup file" and "Backup password" rows, under the weekly backup file row. */
export function BackupFileRows({ locked, onChanged }: { locked: boolean; onChanged: () => void }) {
  const theme = useAppTheme();
  const restoreBackupJson = useHisabAction('restoreBackupJson');
  const [prompt, setPrompt] = useState<Prompt | null>(null);

  const askToRestore = (json: string) => {
    let info: { entries: number; createdAt: string | null };
    try {
      info = describeBackup(json);
    } catch {
      Alert.alert('Not a Wellth backup', 'Choose a wellth-backup-….json file.');
      return;
    }
    const made = info.createdAt ? ` made on ${new Date(info.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
    Alert.alert(
      'Replace your records?',
      `This backup${made} has ${plural(info.entries, 'entry', 'entries')}. Everything on this phone is replaced with it (your lock and keys stay).`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', style: 'destructive', onPress: () => restoreBackupJson(json) },
      ],
    );
  };

  const restore = async () => {
    try {
      const picked = await pickBackupFile();
      if (!picked) return;
      if (picked.kind === 'plain') askToRestore(picked.json);
      else setPrompt({ kind: 'open', open: picked.open });
    } catch {
      Alert.alert('Could not read the file', 'Choose a wellth-backup-….json file.');
    }
  };

  const password = () => {
    if (!locked) {
      setPrompt({ kind: 'set' });
      return;
    }
    Alert.alert('Backup password', 'New backup files are locked with your password. Files saved before stay as they were.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove password', style: 'destructive', onPress: () => setBackupPassword(null).then(onChanged) },
      { text: 'Change', onPress: () => setPrompt({ kind: 'set' }) },
    ]);
  };

  const submit = async (text: string) => {
    const current = prompt;
    if (!current) return;
    if (current.kind === 'set') {
      setPrompt(null);
      if (await setBackupPassword(text)) {
        onChanged();
        Alert.alert('Backup files locked', 'From the next backup, the file opens only with this password. Keep it somewhere safe: a lost password cannot be recovered.');
      } else {
        Alert.alert('Could not save the password', 'Try again.');
      }
      return;
    }
    try {
      const json = await current.open(text);
      setPrompt(null);
      askToRestore(json);
    } catch (err) {
      if (err instanceof WrongPasswordError) Alert.alert('Wrong password', 'That password does not open this backup. Check it and try again.');
      else Alert.alert('Could not read the file', 'Choose a wellth-backup-….json file.');
    }
  };

  return (
    <>
      <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />
      <TouchableOpacity style={styles.menuRow} onPress={restore} activeOpacity={0.7}>
        <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
          <AppIcon name="upload" size={17} color={theme.primary} />
        </View>
        <View style={styles.menuTextCol}>
          <Text style={[styles.menuRowTitle, { color: theme.text }]}>Restore from a backup file</Text>
          <Text style={[styles.menuRowSub, { color: theme.muted }]}>Pick a wellth-backup file to bring records back</Text>
        </View>
        <AppIcon name="chevron-right" size={16} color={theme.muted} />
      </TouchableOpacity>

      <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />
      <TouchableOpacity style={styles.menuRow} onPress={password} activeOpacity={0.7}>
        <View style={[styles.menuIconWrap, { backgroundColor: theme.primarySoft }]}>
          <AppIcon name="lock" size={17} color={locked ? theme.success : theme.primary} />
        </View>
        <View style={styles.menuTextCol}>
          <Text style={[styles.menuRowTitle, { color: theme.text }]}>Backup password</Text>
          <Text style={[styles.menuRowSub, { color: theme.muted }]}>
            {locked ? 'On · backup files open only with your password' : 'Off · backup files can be read by anyone with the file'}
          </Text>
        </View>
        <AppIcon name="chevron-right" size={16} color={theme.muted} />
      </TouchableOpacity>

      {prompt ? (
        <TextPromptModal
          title={prompt.kind === 'set' ? 'Lock backup files' : 'This backup is locked'}
          message={prompt.kind === 'set' ? 'Choose a password for your backup files. It cannot be recovered if you forget it.' : 'Type the backup password.'}
          placeholder="Password"
          confirmLabel={prompt.kind === 'set' ? 'Save' : 'Open'}
          secure
          confirm={prompt.kind === 'set'}
          minLength={prompt.kind === 'set' ? 6 : 1}
          busyLabel="Checking…"
          onSubmit={submit}
          onClose={() => setPrompt(null)}
        />
      ) : null}
    </>
  );
}
