import { MuscleGroup } from '../types/fitness';

export const ALL_MUSCLE_PARTS_BREAKDOWN: Record<
  MuscleGroup,
  {
    id: string;
    name: string;
    target: string;
    color: string;
    primaryExerciseId: string;
    exercises: string[];
  }[]
> = {
  arms: [
    {
      id: 'biceps_long_head',
      name: 'Biceps, long head (outer)',
      target: 'The outer part of the biceps; gives the arm its peak',
      color: '#E07A7A',
      primaryExerciseId: 'arms_barbell_curl',
      exercises: ['Barbell Bicep Curl', 'Incline Dumbbell Curl'],
    },
    {
      id: 'biceps_short_head',
      name: 'Biceps, short head (inner)',
      target: 'The inner part of the biceps; adds thickness from the front',
      color: '#D98AB0',
      primaryExerciseId: 'arms_incline_dumbbell_curl',
      exercises: ['Incline Dumbbell Curl', 'Barbell Bicep Curl'],
    },
    {
      id: 'brachialis',
      name: 'Brachialis',
      target: 'Lies under the biceps; bends the elbow and widens the upper arm',
      color: '#7AA2F7',
      primaryExerciseId: 'arms_dumbbell_hammer_curl',
      exercises: ['Dumbbell Hammer Curl'],
    },
    {
      id: 'triceps_lateral_head',
      name: 'Triceps, lateral head (outer)',
      target: 'The outer part of the triceps; straightens the elbow',
      color: '#5AA9D6',
      primaryExerciseId: 'arms_cable_tricep_pushdown',
      exercises: ['Cable Rope Tricep Pushdown'],
    },
    {
      id: 'triceps_long_head',
      name: 'Triceps, long head (inner)',
      target: 'The biggest part of the triceps, about half of the upper arm',
      color: '#5BC08F',
      primaryExerciseId: 'arms_overhead_tricep_extension',
      exercises: ['Overhead Dumbbell Triceps Extension', 'Barbell Skullcrushers'],
    },
    {
      id: 'forearms',
      name: 'Forearms and grip',
      target: 'Grip strength and steady wrists for every pulling move',
      color: '#9C8CE0',
      primaryExerciseId: 'arms_dumbbell_hammer_curl',
      exercises: ['Dumbbell Hammer Curl'],
    },
  ],
  chest: [
    {
      id: 'chest_upper',
      name: 'Upper chest',
      target: 'Just under the collarbones; trained by incline presses',
      color: '#7AA2F7',
      primaryExerciseId: 'chest_incline_dumbbell_press',
      exercises: ['Incline Dumbbell Press'],
    },
    {
      id: 'chest_mid',
      name: 'Middle chest',
      target: 'The largest part of the chest; most of your pushing strength',
      color: '#E07A7A',
      primaryExerciseId: 'chest_push_up',
      exercises: ['Standard Push-Up', 'Flat Barbell Bench Press'],
    },
    {
      id: 'chest_lower',
      name: 'Lower chest',
      target: 'The lower edge of the chest; trained by dips and decline presses',
      color: '#5BC08F',
      primaryExerciseId: 'chest_barbell_bench_press',
      exercises: ['Barbell Bench Press', 'Parallel Bar Dips'],
    },
    {
      id: 'chest_inner',
      name: 'Inner chest and serratus',
      target: 'Squeezing the arms together, and the muscle along the ribs',
      color: '#5AA9D6',
      primaryExerciseId: 'chest_cable_crossover',
      exercises: ['Standing Cable Crossover'],
    },
  ],
  back: [
    {
      id: 'back_lats',
      name: 'Lats',
      target: 'The wide muscles at the sides of the back; most of your pulling strength',
      color: '#5BC08F',
      primaryExerciseId: 'back_lat_pulldown',
      exercises: ['Lat Pulldown', 'Wide Grip Pull-Ups'],
    },
    {
      id: 'back_mid',
      name: 'Rhomboids and middle back',
      target: 'Pull the shoulder blades together for good posture',
      color: '#5AA9D6',
      primaryExerciseId: 'back_bent_over_row',
      exercises: ['Barbell Bent-Over Row'],
    },
    {
      id: 'back_traps',
      name: 'Traps',
      target: 'From the neck to the upper back; shrug and steady the shoulders',
      color: '#7AA2F7',
      primaryExerciseId: 'back_lat_pulldown',
      exercises: ['Lat Pulldown', 'Barbell Shrugs'],
    },
    {
      id: 'back_erectors',
      name: 'Lower back',
      target: 'Keep the spine straight when you lift or bend',
      color: '#E07A7A',
      primaryExerciseId: 'back_barbell_deadlift',
      exercises: ['Barbell Deadlift'],
    },
  ],
  shoulders: [
    {
      id: 'delts_front',
      name: 'Front shoulders',
      target: 'Lift the arms forward and press weight overhead',
      color: '#D98AB0',
      primaryExerciseId: 'shoulders_barbell_overhead_press',
      exercises: ['Barbell Overhead Press'],
    },
    {
      id: 'delts_lateral',
      name: 'Side shoulders',
      target: 'Lift the arms out to the side; make the shoulders look wider',
      color: '#5AA9D6',
      primaryExerciseId: 'shoulders_dumbbell_lateral_raise',
      exercises: ['Dumbbell Lateral Raise'],
    },
    {
      id: 'delts_rear',
      name: 'Rear shoulders',
      target: 'Pull the arms back; help stop rounded shoulders',
      color: '#5BC08F',
      primaryExerciseId: 'shoulders_dumbbell_lateral_raise',
      exercises: ['Dumbbell Lateral Raise', 'Rear Delt Flyes'],
    },
  ],
  legs: [
    {
      id: 'legs_quads',
      name: 'Quads (front of thigh)',
      target: 'Straighten the knee; work hard in squats and lunges',
      color: '#9C8CE0',
      primaryExerciseId: 'legs_barbell_squat',
      exercises: ['Barbell Back Squat', 'Leg Press'],
    },
    {
      id: 'legs_hamstrings',
      name: 'Hamstrings (back of thigh)',
      target: 'Bend the knee and help you hinge at the hips',
      color: '#E07A7A',
      primaryExerciseId: 'legs_romanian_deadlift',
      exercises: ['Romanian Deadlift'],
    },
    {
      id: 'legs_glutes',
      name: 'Glutes',
      target: 'Drive the hips forward; key for squats, running and posture',
      color: '#7AA2F7',
      primaryExerciseId: 'legs_barbell_squat',
      exercises: ['Barbell Back Squat'],
    },
    {
      id: 'legs_calves',
      name: 'Calves',
      target: 'Push you up onto your toes; help with walking and jumping',
      color: '#5AA9D6',
      primaryExerciseId: 'legs_leg_press',
      exercises: ['Leg Press Calf Extension'],
    },
  ],
  abs: [
    {
      id: 'abs_upper',
      name: 'Upper abs',
      target: 'Curl the chest towards the hips, as in crunches',
      color: '#5AA9D6',
      primaryExerciseId: 'abs_straight_arm_crunch',
      exercises: ['Straight Arm Crunch'],
    },
    {
      id: 'abs_lower',
      name: 'Lower abs',
      target: 'Curl the hips up, as in leg raises',
      color: '#5BC08F',
      primaryExerciseId: 'abs_hanging_leg_raise',
      exercises: ['Hanging Leg Raise'],
    },
    {
      id: 'abs_core',
      name: 'Deep core',
      target: 'Brace the middle and protect the spine; trained by planks',
      color: '#7AA2F7',
      primaryExerciseId: 'abs_plank',
      exercises: ['Core Plank Hold'],
    },
  ],
  fullbody: [
    {
      id: 'full_posterior',
      name: 'Back of the body',
      target: 'Traps, lats, glutes and hamstrings working together',
      color: '#E07A7A',
      primaryExerciseId: 'back_barbell_deadlift',
      exercises: ['Barbell Deadlift'],
    },
    {
      id: 'full_squat',
      name: 'Squat muscles',
      target: 'Legs, glutes and core working together under load',
      color: '#9C8CE0',
      primaryExerciseId: 'legs_barbell_squat',
      exercises: ['Barbell Back Squat'],
    },
    {
      id: 'full_press',
      name: 'Pressing muscles',
      target: 'Chest, front shoulders and triceps pushing together',
      color: '#5AA9D6',
      primaryExerciseId: 'chest_barbell_bench_press',
      exercises: ['Barbell Bench Press'],
    },
  ],
};

export const ARMS_PARTS_BREAKDOWN = ALL_MUSCLE_PARTS_BREAKDOWN.arms;

export const MUSCLE_GROUPS_META: {
  id: MuscleGroup;
  title: string;
  subtitle: string;
  color: string;
  iconName: string;
  keyMuscles: string[];
}[] = [
  {
    id: 'arms',
    title: 'Arms & Forearms',
    subtitle: 'Biceps, triceps, brachialis and grip',
    color: '#E07A7A',
    iconName: 'arm-flex',
    keyMuscles: ['Biceps Brachii', 'Triceps Brachii', 'Brachioradialis', 'Forearm Flexors'],
  },
  {
    id: 'shoulders',
    title: 'Shoulders & Delts',
    subtitle: 'Front, side and rear delts',
    color: '#D98AB0',
    iconName: 'chevron-triple-up',
    keyMuscles: ['Anterior Deltoid', 'Lateral Deltoid', 'Posterior Deltoid', 'Rotator Cuff'],
  },
  {
    id: 'chest',
    title: 'Chest & Pectorals',
    subtitle: 'Upper, middle and lower chest',
    color: '#7AA2F7',
    iconName: 'shield',
    keyMuscles: ['Pectoralis Major', 'Clavicular Head', 'Sternal Head', 'Serratus Anterior'],
  },
  {
    id: 'back',
    title: 'Back & Lats',
    subtitle: 'Lats, rhomboids, traps and lower back',
    color: '#5BC08F',
    iconName: 'human-handsdown',
    keyMuscles: ['Latissimus Dorsi', 'Trapezius', 'Rhomboids', 'Erector Spinae'],
  },
  {
    id: 'abs',
    title: 'Core & Abs',
    subtitle: 'Abs, obliques and deep core',
    color: '#5AA9D6',
    iconName: 'lightning-bolt',
    keyMuscles: ['Rectus Abdominis', 'External Obliques', 'Transverse Abdominis'],
  },
  {
    id: 'legs',
    title: 'Legs & Glutes',
    subtitle: 'Quads, hamstrings, glutes and calves',
    color: '#9C8CE0',
    iconName: 'run',
    keyMuscles: ['Quadriceps Femoris', 'Hamstrings', 'Gluteus Maximus', 'Gastrocnemius & Soleus'],
  },
  {
    id: 'fullbody',
    title: 'Full Body',
    subtitle: 'Conditioning and total-body strength',
    color: '#5AA9D6',
    iconName: 'run',
    keyMuscles: ['Quadriceps', 'Glutes', 'Chest', 'Shoulders', 'Core'],
  },
];
