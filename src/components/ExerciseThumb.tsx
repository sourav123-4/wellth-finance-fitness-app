import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Exercise } from '../types/fitness';
import { useAppTheme } from '../theme/appTheme';
import { EXERCISE_VIDEO_LOOKUP } from '../data/exerciseVideoLookup';
import { fetchExerciseMedia } from '../services/aiProxy';
import { photoDemoFrames } from '../data/exercisePhotoDemos';
import { MuscleBodyThumb, muscleTargetsFor } from './MuscleBodyMap';
import { Deferred } from './Deferred';
import { AppIcon } from './AppIcon';

/**
 * Picture of an exercise: the ExerciseDB still (signed in), else its demo photo, else the bundled thumbnail, else a
 * body map with the worked muscles highlighted. Used wherever an exercise is listed.
 */
export const ExerciseThumb = React.memo(function ExerciseThumb({ exercise, width, height }: { exercise: Exercise; width: number; height: number }) {
  const theme = useAppTheme();
  const targets = useMemo(() => muscleTargetsFor(exercise), [exercise]);
  const [remote, setRemote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // The photo that has finished loading; until then a light icon shows, never an empty box.
  const [loadedUri, setLoadedUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const lookup = EXERCISE_VIDEO_LOOKUP[exercise.id];
    setRemote(null);
    setFailed(false);
    if (lookup) {
      fetchExerciseMedia(lookup).then(media => {
        if (!cancelled && media.imageUrl) setRemote(media.imageUrl);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [exercise.id]);

  const uri = !failed ? remote || photoDemoFrames(exercise.id)?.[1] || exercise.thumbnailUrl || null : null;

  return (
    <View style={[styles.box, { width, height, backgroundColor: theme.dark ? theme.surfaceAlt : '#ffffff', borderColor: theme.borderSoft }]}>
      {!uri ? (
        // The body map has many shapes: drawn a frame after the card, so lists open quickly.
        <Deferred minHeight={height}>
          <MuscleBodyThumb primary={targets.primary} secondary={targets.secondary} scale={Math.min(width, height) / 400} />
        </Deferred>
      ) : loadedUri !== uri ? (
        <AppIcon name="dumbbell" size={Math.round(Math.min(width, height) * 0.34)} color={theme.subtle} />
      ) : null}
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onLoad={() => setLoadedUri(uri)}
          onError={() => setFailed(true)}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  box: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
