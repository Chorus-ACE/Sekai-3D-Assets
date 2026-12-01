import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'scripts'))
import device_sources as sources

class MetadataSourceTests(unittest.TestCase):
    def test_japanese_host_fallback_requires_current_asset_index(self):
        version = {'appVersion': '7.1.1', 'appHash': 'app-hash',
                   'assetVersion': '7.1.0.100', 'assetHash': 'asset-hash'}
        expected_index_path = '/api/version/7.1.0.100/asset-hash/os/android'
        for discovery_status, index_status, expected_host in (
            (200, 200, 'discovered-host'),
            (403, 200, 'known-host'),
            (403, 404, 'known-host'),
            (500, None, None),
        ):
            with self.subTest(discovery_status=discovery_status, index_status=index_status):
                source = sources.Source.__new__(sources.Source)
                source.region, source.version = 'jp', version
                source.session = sources.requests.Session()
                discovery = sources.requests.Response()
                discovery.status_code = discovery_status
                index_response = sources.requests.Response()
                index_response.status_code = index_status
                discovery_result = ((b'version', {}) if discovery_status == 200 else
                                    sources.requests.HTTPError(response=discovery))
                index_result = ((b'index', {}) if index_status == 200 else
                                sources.requests.HTTPError(response=index_response))
                bundles = {'character/model': {}}
                decoded = {b'version': {'assetbundleHostHash': 'discovered-host'},
                           b'index': {'bundles': bundles}}
                with (patch.object(sources, 'get', side_effect=[(b'', {'Set-Cookie': 'signed'}),
                                                               discovery_result, index_result]) as get,
                      patch.object(sources, 'read', return_value={'jp': {'assetHost': 'known-host'}}),
                      patch.object(source, 'unpack', side_effect=decoded.__getitem__)):
                    if index_status == 200:
                        self.assertEqual(source.index(), bundles)
                    else:
                        with self.assertRaises(sources.requests.HTTPError) as caught:
                            source.index()
                        self.assertEqual(caught.exception.response.status_code, index_status or discovery_status)
                    self.assertEqual(get.call_count, 3 if expected_host else 2)
                    if expected_host:
                        self.assertEqual(get.call_args.args[1],
                                         f'https://production-{expected_host}-assetbundle-info.sekai.colorfulpalette.org'
                                         + expected_index_path)

    def test_dependency_closure_rejects_missing_cycles_and_traversal(self):
        index = {'model': {'dependencies': ['shared']}, 'shared': {}}
        self.assertEqual(sources.dependencies(index, ['model', 'shared']), ['model', 'shared'])
        for key in ['../escape', '/absolute', 'absent']:
            with self.assertRaises(ValueError): sources.dependencies(index, [key])
        index['shared']['dependencies'] = ['model']
        with self.assertRaises(ValueError): sources.dependencies(index, ['model'])

    def test_regional_crc_descriptors_keep_paths_and_are_not_binary_hashes(self):
        value = sources.descriptor({'fileSize': 123, 'crc': 42, 'downloadPath': 'ios7'})
        self.assertEqual(value, {'bytes':123, 'upstreamHash':None, 'upstreamCRC':42, 'downloadPath':'ios7'})
        self.assertNotIn('sha256', value)
        for size in [0, -1, 32 * 1024 * 1024 + 1]:
            with self.assertRaises(ValueError): sources.descriptor({'fileSize':size, 'hash':'build'})
        with self.assertRaises(ValueError): sources.descriptor({'fileSize':123})

    def test_source_markers_remain_relative_to_the_asset_root(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = pathlib.Path(temporary)
            self.assertEqual(sources.source_path(str(root/'face/model.bundle'), root), 'face/model')
            self.assertIsNone(sources.source_path(None, root))
            with self.assertRaises(ValueError): sources.source_path(str(root.parent/'outside.bundle'), root)
            with self.assertRaises(ValueError): sources.source_path(str(root/'model.txt'), root)

    def test_public_part_preserves_regional_identity_attachment_and_empty_values(self):
        value = sources.public_part({'characterId':21, 'unit':'idol', 'partType':'head', 'costume3dId':1,
            'name':'', 'colorId':0, 'attachNode':None, 'headCostume3dAssetbundleType':'head_and_hair'})
        self.assertEqual(value['id'], '21:idol:head:1')
        self.assertEqual(value['name'], '')
        self.assertEqual(value['colorId'], 0)
        self.assertIsNone(value['attachNode'])
        self.assertEqual(value['headCostume3dAssetbundleType'], 'head_and_hair')

if __name__ == '__main__': unittest.main()
