import os
import sys

ROOT = os.path.join('mobile', 'src')
OLD = "import { Ionicons } from '@expo/vector-icons';"
TAB_FILES = {'MainTabs.tsx', 'AdminTabs.tsx'}
TAB_EDITS = [
    (
        "return <Ionicons name={focused ? icon.on : icon.off} size={26} color={color} />;",
        "return <AnimatedTabIcon on={icon.on} off={icon.off} focused={focused} color={color} />;",
    ),
    (
        "    <Tab.Navigator\n      screenOptions={({ route }) => ({",
        "    <Tab.Navigator\n      screenListeners={{\n        tabPress: () => {\n          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});\n        },\n      }}\n      screenOptions={({ route }) => ({",
    ),
]


def load(path):
    with open(path, 'r', encoding='utf-8', newline='') as f:
        raw = f.read()
    return raw.replace('\r\n', '\n'), '\r\n' in raw


def save(path, text, crlf):
    out = text.replace('\n', '\r\n') if crlf else text
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(out)


def rel_import(path):
    target = os.path.join(ROOT, 'ui', 'Icon')
    rel = os.path.relpath(target, os.path.dirname(path)).replace(os.sep, '/')
    return rel if rel.startswith('.') else './' + rel


changes = {}
problems = []
seen_tabs = set()

for dirpath, _, names in os.walk(ROOT):
    for n in names:
        if not n.endswith('.tsx'):
            continue
        p = os.path.join(dirpath, n)
        text, crlf = load(p)
        count = text.count(OLD)
        if count == 0:
            continue
        if count > 1:
            problems.append(p + ': import line found ' + str(count) + ' times')
            continue
        new_import = "import { Icon as Ionicons } from '" + rel_import(p) + "';"
        if n in TAB_FILES:
            seen_tabs.add(n)
            new_import += "\nimport AnimatedTabIcon from '../components/AnimatedTabIcon';\nimport * as Haptics from 'expo-haptics';"
        text = text.replace(OLD, new_import)
        if n in TAB_FILES:
            for old, new in TAB_EDITS:
                c = text.count(old)
                if c != 1:
                    problems.append(p + ': anchor found ' + str(c) + ' times: ' + old[:50])
                else:
                    text = text.replace(old, new)
        changes[p] = (text, crlf)

for t in TAB_FILES - seen_tabs:
    problems.append(t + ': not found')

if problems:
    print('ABORTED, nothing written')
    for line in problems:
        print(' -', line)
    sys.exit(1)

for p, (text, crlf) in changes.items():
    save(p, text, crlf)

print('Updated ' + str(len(changes)) + ' files')
