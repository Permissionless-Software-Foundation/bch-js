/*
  Offline unit tests for P2SH32 payment support.

  A P2SH32 address (cashaddr version byte 11, type P2SH, 32-byte hash) locks
  its output with OP_HASH256 <32-byte hash256> OP_EQUAL (aa20<hash>87). It can
  not be converted to a legacy base58 address, and before this support was
  added, paying such an address threw:

    Expected property "0" of type Buffer(Length: 20), got Buffer(Length: 32)

  All tests are offline: no network calls, no real keys, nothing is broadcast.
  The P2SH32 address fixture is the M12Pool32 registry pool contract address.
*/

import assert from 'assert'
import Bitcoin from '@psf/bitcoincashjs-lib'
import BCHJS from '../../src/bch-js.js'

// P2SH32 cashaddr from the pin-service (version byte 11).
const P2SH32_ADDRESS = 'bitcoincash:pwkte358gcgm9rm62pj6m40wvvt06hky5ljzr68rnjxmsjm6u3yw6gy82cs8e'
const P2SH32_HASH = 'acbcc6874611b28f7a5065add5ee6316fd5ec4a7e421e8e39c8db84b7ae448ed'
const P2SH32_LOCKING_SCRIPT = `aa20${P2SH32_HASH}87`

// P2PKH (hash160 76a04053bda0a88bda5177b86a15c3b29f559873).
const P2PKH_ADDRESS = 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a'
const P2PKH_LEGACY_ADDRESS = '1HiaTupadqQN66Tvgt7QSE5Wg13BUy25eN'
const P2PKH_LOCKING_SCRIPT = '76a91476a04053bda0a88bda5177b86a15c3b29f55987388ac'

// P2SH20 (cashaddr version byte 8, same 20-byte hash).
const P2SH20_ADDRESS = 'bitcoincash:ppm2qsznhks23z7629mms6s4cwef74vcwvn0h829pq'
const P2SH20_LOCKING_SCRIPT = 'a91476a04053bda0a88bda5177b86a15c3b29f55987387'

describe('#P2SH32 payments', () => {
  let bchjs

  beforeEach(() => {
    bchjs = new BCHJS()
  })

  describe('#Address.isP2SH32Address()', () => {
    it('should detect a P2SH32 cash address', () => {
      assert.strictEqual(bchjs.Address.isP2SH32Address(P2SH32_ADDRESS), true)
    })

    it('should detect a P2SH32 cash address without the prefix', () => {
      const noPrefix = P2SH32_ADDRESS.replace('bitcoincash:', '')
      assert.strictEqual(bchjs.Address.isP2SH32Address(noPrefix), true)
    })

    it('should reject a P2PKH address', () => {
      assert.strictEqual(bchjs.Address.isP2SH32Address(P2PKH_ADDRESS), false)
    })

    it('should reject a P2SH20 address', () => {
      assert.strictEqual(bchjs.Address.isP2SH32Address(P2SH20_ADDRESS), false)
    })

    it('should reject a legacy address', () => {
      assert.strictEqual(
        bchjs.Address.isP2SH32Address(P2PKH_LEGACY_ADDRESS),
        false
      )
    })

    it('should reject an eCash (XEC) address', () => {
      const xec = 'ecash:qpm2qsznhks23z7629mms6s4cwef74vcwvdanqz3ylu'
      assert.strictEqual(bchjs.Address.isP2SH32Address(xec), false)
    })

    it('should reject an invalid address', () => {
      assert.strictEqual(bchjs.Address.isP2SH32Address('not-an-address'), false)
    })

    it('should reject non-string input', () => {
      assert.strictEqual(bchjs.Address.isP2SH32Address(123), false)
      assert.strictEqual(bchjs.Address.isP2SH32Address(null), false)
      assert.strictEqual(bchjs.Address.isP2SH32Address(undefined), false)
      assert.strictEqual(bchjs.Address.isP2SH32Address(''), false)
    })
  })

  describe('#TransactionBuilder.p2sh32OutputScript()', () => {
    it('should build the aa20<hash>87 locking script for a P2SH32 address', () => {
      const script = bchjs.TransactionBuilder.p2sh32OutputScript(P2SH32_ADDRESS)

      assert.ok(script instanceof Buffer)
      assert.strictEqual(script.length, 35)
      assert.strictEqual(script.toString('hex'), P2SH32_LOCKING_SCRIPT)
    })

    it('should return null for a P2PKH address', () => {
      assert.strictEqual(
        bchjs.TransactionBuilder.p2sh32OutputScript(P2PKH_ADDRESS),
        null
      )
    })

    it('should return null for a non-string input', () => {
      assert.strictEqual(
        bchjs.TransactionBuilder.p2sh32OutputScript(123),
        null
      )
      assert.strictEqual(
        bchjs.TransactionBuilder.p2sh32OutputScript(null),
        null
      )
    })
  })

  describe('#TransactionBuilder.addOutput()', () => {
    it('should add a P2SH32 output to the transaction', () => {
      const tb = new bchjs.TransactionBuilder('mainnet')
      const keyPair = Bitcoin.ECPair.makeRandom()
      tb.addInput('f'.repeat(64), 0)
      tb.addOutput(P2SH32_ADDRESS, 600)
      tb.sign(0, keyPair, undefined, tb.hashTypes.SIGHASH_ALL, 100000)

      const tx = tb.build()

      assert.ok(tx.outs.length >= 1)
      assert.strictEqual(tx.outs[0].script.toString('hex'), P2SH32_LOCKING_SCRIPT)
    })

    it('should keep the legacy P2PKH output path unchanged', () => {
      const tb = new bchjs.TransactionBuilder('mainnet')
      const keyPair = Bitcoin.ECPair.makeRandom()
      tb.addInput('f'.repeat(64), 0)
      tb.addOutput(P2PKH_ADDRESS, 1000)
      tb.sign(0, keyPair, undefined, tb.hashTypes.SIGHASH_ALL, 100000)

      const tx = tb.build()

      assert.strictEqual(tx.outs[0].script.toString('hex'), P2PKH_LOCKING_SCRIPT)
    })

    it('should keep the P2SH20 output path unchanged', () => {
      const tb = new bchjs.TransactionBuilder('mainnet')
      const keyPair = Bitcoin.ECPair.makeRandom()
      tb.addInput('f'.repeat(64), 0)
      tb.addOutput(P2SH20_ADDRESS, 1000)
      tb.sign(0, keyPair, undefined, tb.hashTypes.SIGHASH_ALL, 100000)

      const tx = tb.build()

      assert.strictEqual(tx.outs[0].script.toString('hex'), P2SH20_LOCKING_SCRIPT)
    })
  })
})
