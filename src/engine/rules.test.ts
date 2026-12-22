import { describe, it, expect } from 'vitest'
import { rollDice, isDouble, calcRent, canBuild, ownsMonopoly } from './rules'
import { createGame, buy, pay } from './game'

function makeGame() {
  return createGame(['Alice','Bob'], ['🐘','🧇'], [false,false])
}

describe('dice', () => {
  it('rolls values between 1 and 6 and detects doubles', () => {
    for(let i=0;i<30;i++){ const d=rollDice(); expect(d[0]).toBeGreaterThanOrEqual(1); expect(d[0]).toBeLessThanOrEqual(6); expect(d[1]).toBeGreaterThanOrEqual(1); expect(d[1]).toBeLessThanOrEqual(6); }
    expect(isDouble([3,3])).toBe(true)
    expect(isDouble([2,5])).toBe(false)
  })
})

describe('rent & monopoly', () => {
  it('doubles rent on monopoly and uses house rent', () => {
    const g = makeGame()
    g.ownership[1] = { owner: 0, houses: 0, mortgaged: false }
    expect(calcRent(g, g.board[1], 7)).toBe(2)
    g.ownership[3] = { owner: 0, houses: 0, mortgaged: false }
    expect(calcRent(g, g.board[1], 7)).toBe(4)
    g.ownership[1].houses = 2
    g.ownership[3].houses = 2
    expect(calcRent(g, g.board[1], 7)).toBe(30)
  })
  it('station rent scales with count', () => {
    const g = makeGame()
    g.ownership[5] = { owner: 0, houses: 0, mortgaged: false }
    expect(calcRent(g, g.board[5], 7)).toBe(25)
    g.ownership[15] = { owner: 0, houses: 0, mortgaged: false }
    expect(calcRent(g, g.board[5], 7)).toBe(50)
  })
})

describe('build rules', () => {
  it('enforces monopoly and even building', () => {
    const g = makeGame()
    g.ownership[1] = { owner: 0, houses: 0, mortgaged: false }
    g.ownership[3] = { owner: 0, houses: 0, mortgaged: false }
    expect(ownsMonopoly(g,0,'brown')).toBe(true)
    expect(canBuild(g, 0, 1)).toBe(true)
    g.ownership[1].houses = 1
    expect(canBuild(g, 0, 1)).toBe(false)
    expect(canBuild(g, 0, 3)).toBe(true)
  })
})

describe('transactions & bankruptcy', () => {
  it('buy deducts money and assigns ownership', () => {
    const g = makeGame()
    g.players[0].position = 1
    g.phase = 'buy'
    buy(g)
    expect(g.players[0].money).toBe(1440)
    expect(g.ownership[1].owner).toBe(0)
  })
  it('bankruptcy transfers assets to creditor and ends game', () => {
    const g = makeGame()
    // Bob owns a property
    g.ownership[1] = { owner: 1, houses: 0, mortgaged: false }
    g.players[0].money = 10
    // Alice pays Bob more than she has
    pay(g, g.players[0], 50, g.players[1])
    expect(g.players[0].bankrupt).toBe(true)
    // Bob should receive Alice's remaining money/payment and own nothing transferred oddly? 
    // Alice had no properties; Bob keeps his. Game should be over (only Bob left).
    expect(g.phase).toBe('gameover')
    expect(g.winner).toBe(1)
  })
})
