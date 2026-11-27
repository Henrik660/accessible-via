import {
  isKeyboardDefinitionV2,
  isKeyboardDefinitionV3,
  isVIADefinitionV2,
  isVIADefinitionV3,
  keyboardDefinitionV2ToVIADefinitionV2,
  keyboardDefinitionV3ToVIADefinitionV3,
} from '@the-via/reader';
import type {
  DefinitionVersion,
  VIADefinitionV2,
  VIADefinitionV3,
} from '@the-via/reader';

// Reading a keyboard definition (.json) chosen by the user: the file a
// keyboard maker ships for VIA, or one built from QMK sources. Shared by the
// Design tab and the Configure page's "Load definition file" button.

type SchemaError = {
  instancePath?: string;
  dataPath?: string;
  schemaPath?: string;
  keyword?: string;
  message?: string;
};

export const formatDefinitionError = (fileName: string, error: SchemaError) => {
  if (error.keyword === 'not' && error.schemaPath === '#/allOf/0/not') {
    return `${fileName} keycodes: qmk_lighting cannot be combined with explicit QMK lighting keycode modules`;
  }

  const path = error.instancePath || error.dataPath;
  return `${fileName} ${path ? path + ': ' : 'Object: '}${error.message}`;
};

export const makeReaderPromise = (file: File): Promise<[string, string]> => {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (!reader.result) return rej();
      res([file.name, reader.result.toString()]);
    };
    reader.onerror = rej;
    reader.onabort = rej;
    reader.readAsBinaryString(file);
  });
};

export type DefinitionFileResult =
  | {
      ok: true;
      definition: VIADefinitionV2 | VIADefinitionV3;
      version: DefinitionVersion;
    }
  | {ok: false; errors: string[]};

// Accepts either definition version, in either the authoring format or VIA's
// compiled one, and says which it was. Tries V3 first: current firmware
// (protocol 11 and up) needs a V3 definition.
export const readDefinitionFile = async (
  file: File,
): Promise<DefinitionFileResult> => {
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch (err: any) {
    return {
      ok: false,
      errors: [`${file.name} is not valid JSON: ${err?.message ?? err}`],
    };
  }

  // The conversions throw for things the schema allows, notably QMK's
  // placeholder vendor ID 0xFEED, which VIA refuses outright.
  const convert = (
    fn: () => VIADefinitionV2 | VIADefinitionV3,
    version: DefinitionVersion,
  ): DefinitionFileResult => {
    try {
      return {ok: true, definition: fn(), version};
    } catch (err: any) {
      const message = String(err?.message ?? err);
      return {
        ok: false,
        errors: [
          /0xFEED/i.test(message)
            ? `${file.name} uses vendor ID 0xFEED, QMK's placeholder. VIA does not accept it: the keyboard's firmware needs its own vendor ID.`
            : `${file.name}: ${message}`,
        ],
      };
    }
  };

  if (isVIADefinitionV3(json)) {
    return {ok: true, definition: json, version: 'v3'};
  }
  if (isKeyboardDefinitionV3(json)) {
    return convert(() => keyboardDefinitionV3ToVIADefinitionV3(json), 'v3');
  }
  // Report what was wrong against the V3 authoring format, the one a keyboard
  // maker's file is most likely meant to be.
  const v3Errors = isKeyboardDefinitionV3.errors || [];
  if (isVIADefinitionV2(json)) {
    return {ok: true, definition: json, version: 'v2'};
  }
  if (isKeyboardDefinitionV2(json)) {
    return convert(() => keyboardDefinitionV2ToVIADefinitionV2(json), 'v2');
  }

  const errors = v3Errors.map((e) =>
    formatDefinitionError(file.name, e as SchemaError),
  );
  return {
    ok: false,
    errors: errors.length
      ? errors
      : [`${file.name} is not a VIA keyboard definition.`],
  };
};
