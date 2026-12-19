"""Replace JS-only changes in a matching native APK; caller must zipalign and sign.
Never use when native dependencies, configuration, resources or assets changed.
"""
import argparse,struct,zipfile
from pathlib import Path
parser=argparse.ArgumentParser();parser.add_argument('base_apk');parser.add_argument('hermes_bundle');parser.add_argument('output_apk');args=parser.parse_args()
bundle=Path(args.hermes_bundle).read_bytes()
with zipfile.ZipFile(args.base_apk) as original:
 old=original.read('assets/index.android.bundle')
 if old[:12]!=bundle[:12]:raise SystemExit('Hermes magic/version mismatch; rebuild native shell.')
 with zipfile.ZipFile(args.output_apk,'w') as output:
  for info in original.infolist():
   if info.filename.startswith('META-INF/') and (info.filename.upper().endswith(('.RSA','.DSA','.EC','.SF')) or info.filename.upper()=='META-INF/MANIFEST.MF'):continue
   output.writestr(info,bundle if info.filename=='assets/index.android.bundle' else original.read(info.filename))
print('Updated embedded Hermes bundle; APK must now be aligned and signed.')
