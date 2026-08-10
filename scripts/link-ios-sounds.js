#!/usr/bin/env node
/**
 * Adds `ios/zigzagball/sounds` to the Xcode project as a folder reference in
 * "Copy Bundle Resources", so react-native-sound can load the WAVs from
 * `Sound.MAIN_BUNDLE + '/sounds/<name>.wav'` on iOS.
 *
 * A folder reference (blue folder) is used on purpose: any file added to the
 * folder later is bundled without touching the project file again.
 *
 * Idempotent. Run: npm run sounds:ios
 */
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(
  __dirname,
  '..',
  'ios',
  'zigzagball.xcodeproj',
  'project.pbxproj',
);

// Stable, hand-picked ids (24 hex chars) so re-running never duplicates entries.
const FILE_REF = 'FADE0000000000000000A001';
const BUILD_FILE = 'FADE0000000000000000A002';

let src = fs.readFileSync(PROJECT, 'utf8');

if (src.includes(FILE_REF)) {
  console.log('iOS: sounds folder already linked, nothing to do.');
  process.exit(0);
}

const insertAfter = (marker, text) => {
  const i = src.indexOf(marker);
  if (i === -1) {
    console.error(`iOS: could not find anchor \`${marker}\` in project.pbxproj.`);
    process.exit(1);
  }
  const at = i + marker.length;
  src = src.slice(0, at) + text + src.slice(at);
};

// 1. PBXBuildFile entry
insertAfter(
  '/* Begin PBXBuildFile section */\n',
  `\t\t${BUILD_FILE} /* sounds in Resources */ = {isa = PBXBuildFile; fileRef = ${FILE_REF} /* sounds */; };\n`,
);

// 2. PBXFileReference entry (folder reference)
insertAfter(
  '/* Begin PBXFileReference section */\n',
  `\t\t${FILE_REF} /* sounds */ = {isa = PBXFileReference; lastKnownFileType = folder; name = sounds; path = zigzagball/sounds; sourceTree = "<group>"; };\n`,
);

// 3. Show it inside the app group in the Xcode navigator
insertAfter(
  '13B07FAE1A68108700A75B9A /* zigzagball */ = {\n\t\t\tisa = PBXGroup;\n\t\t\tchildren = (\n',
  `\t\t\t\t${FILE_REF} /* sounds */,\n`,
);

// 4. Copy Bundle Resources
insertAfter(
  '13B07F8E1A680F5B00A75B9A /* Resources */ = {\n\t\t\tisa = PBXResourcesBuildPhase;\n\t\t\tbuildActionMask = 2147483647;\n\t\t\tfiles = (\n',
  `\t\t\t\t${BUILD_FILE} /* sounds in Resources */,\n`,
);

fs.writeFileSync(PROJECT, src);
console.log('iOS: linked zigzagball/sounds into Copy Bundle Resources.');
