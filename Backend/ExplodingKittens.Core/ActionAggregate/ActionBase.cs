using ExplodingKittens.Core.ActionAggregate.Contracts;
using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.ActionAggregate;

/// <inheritdoc cref="IAction"/>
public abstract class ActionBase : IAction
{
    private readonly Dictionary<Guid, NopeDecision> _playerNopeDecisions = new();

    protected ActionBase(IGame game, Guid playerId, IReadOnlyList<Card> cards, bool canBeNoped)
    {
        Game = game;
        PlayerId = playerId;
        Cards = cards.ToList();
        CanBeNoped = canBeNoped;

        // Every player that is still in the game gets a say in noping the action.
        // The player that plays the action obviously doesn't nope it.
        foreach (IPlayer player in game.Players.Where(p => !p.Eliminated))
        {
            bool needsToDecide = canBeNoped && player.Id != playerId;
            _playerNopeDecisions[player.Id] = needsToDecide ? NopeDecision.NotDecided : NopeDecision.NotNoping;
        }
    }

    protected ActionBase(IGame game, Guid playerId, IReadOnlyList<Card> cards, bool canBeNoped, Card? targetCard, Guid? targetPlayerId, int? drawPileIndex) : this(game, playerId, cards, canBeNoped)
    {
        TargetCard = targetCard;
        TargetPlayerId = targetPlayerId;
        DrawPileIndex = drawPileIndex;
    }

    protected IGame Game { get; }

    public Guid PlayerId { get; }
    public IReadOnlyList<Card> Cards { get; }
    public bool CanBeNoped { get; }
    public Guid? TargetPlayerId { get; }
    public Card? TargetCard { get; set; }
    public int? DrawPileIndex { get; }
    public IReadOnlyDictionary<Guid, NopeDecision> PlayerNopeDecisions => _playerNopeDecisions;
    public bool IsNoped => _playerNopeDecisions.Values.Any(d => d == NopeDecision.Nope);
    public bool IsExecuted { get; private set; }

    public void Nope(Guid nopingPlayerId)
    {
        if (!CanBeNoped)
        {
            throw new InvalidOperationException("This action cannot be noped.");
        }
        if (IsExecuted)
        {
            throw new InvalidOperationException("This action is already executed.");
        }
        if (!_playerNopeDecisions.ContainsKey(nopingPlayerId))
        {
            throw new InvalidOperationException("This player cannot nope the action.");
        }

        // Noping a noped action undoes the nope
        NopeDecision newDecision = IsNoped ? NopeDecision.NotNoping : NopeDecision.Nope;
        foreach (Guid playerId in _playerNopeDecisions.Keys.ToList())
        {
            _playerNopeDecisions[playerId] = NopeDecision.NotDecided;
        }
        _playerNopeDecisions[nopingPlayerId] = newDecision;

        TryExecute();
    }

    public void ConfirmNotNoping(Guid notNopingPlayerId)
    {
        if (IsExecuted)
        {
            return;
        }
        if (_playerNopeDecisions.TryGetValue(notNopingPlayerId, out NopeDecision decision) && decision != NopeDecision.Nope)
        {
            _playerNopeDecisions[notNopingPlayerId] = NopeDecision.NotNoping;
        }
        TryExecute();
    }

    /// <summary>
    /// Executes the action when every player has decided whether to nope it.
    /// A noped action is marked as executed without its effect being applied.
    /// </summary>
    internal void TryExecute()
    {
        if (IsExecuted)
        {
            return;
        }
        if (_playerNopeDecisions.Values.Any(d => d == NopeDecision.NotDecided))
        {
            return;
        }
        if (IsNoped)
        {
            IsExecuted = true;
            return;
        }
        if (!IsReadyToExecute)
        {
            return;
        }
        Execute();
        IsExecuted = true;
    }

    /// <summary>
    /// Some actions need extra input before they can be executed (e.g. the card to give for a 'Favor').
    /// </summary>
    protected virtual bool IsReadyToExecute => true;

    protected IPlayer Player => Game.GetPlayerById(PlayerId);

    protected IPlayer TargetPlayer => Game.GetPlayerById(TargetPlayerId!.Value);

    /// <summary>
    /// Classes that inherit from ActionBase should implement this method to execute the specific logic of the action.
    /// </summary>
    protected abstract void Execute();
}
